import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError, Customer, Transaction, handleLimitError } from '../lib/api';
import { addPendingTransaction, getCachedCustomers } from '../lib/offline';
import { hapticNotification } from '../lib/telegram';
import { formatMoney, formatDate } from '../lib/format';
import { currencySuffix, getCurrency } from '../lib/currency';
import { useDigitalReceipt } from '../lib/useDigitalReceipt';
import { buildShareLinks, openReceiptShare } from '../lib/receipt';
import { ReceiptItem } from '../components/ReceiptTemplate';
import { PageSkeleton, ErrorBanner, useToast, FirstVisitHint } from '../components/ui';

const QUICK_AMOUNTS = [10000, 50000, 100000, 500000, 1000000];

function paymentQuickChips(max: number): number[] {
  const chips = new Set<number>();
  if (max > 0) {
    chips.add(max);
    chips.add(Math.floor(max / 2));
    chips.add(Math.floor(max / 4));
    for (const p of QUICK_AMOUNTS) {
      if (p <= max) chips.add(p);
    }
  }
  return [...chips].sort((a, b) => a - b);
}

function AddTransactionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const preselectedCustomer = searchParams.get('customer');
  const preselectedType = searchParams.get('type') as 'debt' | 'payment' | null;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [usingCache, setUsingCache] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [customerId, setCustomerId] = useState(preselectedCustomer || '');
  const [type, setType] = useState<'debt' | 'payment'>(preselectedType || 'debt');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');
  const [customerDebts, setCustomerDebts] = useState<Transaction[]>([]);
  const [debtsLoading, setDebtsLoading] = useState(false);
  const [savedTx, setSavedTx] = useState<{
    customerId: string;
    type: 'debt' | 'payment';
    amount: number;
    description?: string;
  } | null>(null);
  const receipt = useDigitalReceipt();

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Load the selected customer's debts so the payment flow can show what is
  // owed and suggest amounts that never exceed it.
  useEffect(() => {
    let active = true;
    if (type !== 'payment' || !customerId) {
      setCustomerDebts([]);
      return;
    }
    setDebtsLoading(true);
    api
      .getTransactions({ customer_id: customerId, type: 'debt' })
      .then((debts) => {
        if (active) setCustomerDebts(debts);
      })
      .catch(() => {
        if (active) setCustomerDebts([]);
      })
      .finally(() => {
        if (active) setDebtsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customerId, type]);

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const onViewportChange = () => {
      const diff = window.innerHeight - vv.height;
      setKeyboardHeight(Math.max(0, diff));
    };

    vv.addEventListener('resize', onViewportChange);
    vv.addEventListener('scroll', onViewportChange);
    return () => {
      vv.removeEventListener('resize', onViewportChange);
      vv.removeEventListener('scroll', onViewportChange);
    };
  }, []);

  async function loadCustomers() {
    try {
      setLoading(true);
      const data = await api.getCustomers();
      setCustomers(data);
      setError(false);
      setUsingCache(false);
    } catch {
      try {
        const cached = await getCachedCustomers();
        if (cached && cached.length > 0) {
          setCustomers(cached);
          setError(false);
          setUsingCache(true);
        } else {
          setError(true);
        }
      } catch {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  const amountValid = /^\d+$/.test(amount) && parseInt(amount, 10) > 0;
  const showAmountError = amount.length > 0 && !amountValid;

  const selectedCustomer = customers.find(c => c.id === customerId);
  const outstanding = Math.round(Math.max((selectedCustomer?.total_debt ?? 0) - (selectedCustomer?.total_paid ?? 0), 0));
  const activeDebts = customerDebts
    .filter(d => d.debt_status !== 'paid' && (d.amount - (d.paid_amount ?? 0)) > 0)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const quickChips = type === 'payment'
    ? paymentQuickChips(outstanding)
    : QUICK_AMOUNTS;
  const parsedAmount = amountValid ? parseInt(amount, 10) : 0;
  const overPayment = type === 'payment' && selectedCustomer && parsedAmount > outstanding;
  const canSubmit = customerId && amountValid && !overPayment;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !amountValid) return;
    if (overPayment) {
      hapticNotification('error');
      toast(t('addTransaction.paymentOverDebt', { max: formatMoney(outstanding) }), 'error');
      return;
    }

    const parsedAmount = parseInt(amount, 10);

    setSubmitting(true);
    try {
      if (navigator.onLine) {
        await api.addTransaction({
          customer_id: customerId,
          type,
          amount: parsedAmount,
          description: description || undefined,
        });
        hapticNotification('success');
        setSavedTx({
          customerId,
          type,
          amount: parsedAmount,
          description: description || undefined,
        });
      } else {
        await addPendingTransaction({
          customer_id: customerId,
          type,
          amount: parsedAmount,
          description: description || undefined,
        });
        hapticNotification('success');
        toast(t('addTransaction.offlineWarning'), 'warning');
        navigate(-1);
      }
    } catch (err) {
      if (handleLimitError(err)) return;
      if (navigator.onLine && err instanceof ApiError) {
        const message = err.message || t('toast.error');
        hapticNotification('error');
        toast(message, 'error');
        return;
      }
      await addPendingTransaction({
        customer_id: customerId,
        type,
        amount: parsedAmount,
        description: description || undefined,
      });
      hapticNotification('success');
      toast(t('addTransaction.offlineWarning'), 'warning');
      navigate(-1);
    } finally {
      setSubmitting(false);
    }
  }

  const filteredCustomers = search
    ? customers.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone?.includes(search)
      )
    : customers;

  const savedCustomer = savedTx ? customers.find((c) => c.id === savedTx.customerId) : undefined;

  async function handleSendReceipt() {
    if (!savedTx || !savedCustomer) return;
    const isDebt = savedTx.type === 'debt';
    const items: ReceiptItem[] = [
      {
        label: savedTx.description || (isDebt ? t('receipt.debtItem') : t('receipt.paymentItem')),
        value: `${formatMoney(savedTx.amount)} ${currencySuffix()}`,
      },
    ];
    receipt.reset();
    try {
      const ok = await receipt.send({
        customer: savedCustomer,
        totalLabel: isDebt ? t('receipt.totalLabel') : t('receipt.paymentLabel'),
        items,
        amount: savedTx.amount,
        status: isDebt ? t('receipt.statusNasiya') : t('receipt.statusPaid'),
        statusColor: isDebt ? '#E74C3C' : '#27AE60',
        botMessage: (profile) => {
          const shop = profile.business_name || profile.full_name || '';
          return isDebt
            ? `${t('receipt.greeting', { name: savedCustomer.name })} ${formatMoney(savedTx.amount)} ${currencySuffix()} qarz yozildi. ${shop}`
            : `${t('receipt.greeting', { name: savedCustomer.name })} ${formatMoney(savedTx.amount)} ${currencySuffix()} to'lov qabul qilindi. Rahmat! ${shop}`;
        },
        shareText: (profile) => {
          const shop = profile.business_name || profile.full_name || '';
          return isDebt
            ? `${t('receipt.greeting', { name: savedCustomer.name })}\n${shop}\nQarz: ${formatMoney(savedTx.amount)} ${currencySuffix()}`
            : `${t('receipt.greeting', { name: savedCustomer.name })}\n${shop}\nTo'lov: ${formatMoney(savedTx.amount)} ${currencySuffix()}`;
        },
      });
      if (ok) hapticNotification('success');
    } catch (err: any) {
      hapticNotification('error');
      toast(err?.message || t('receipt.error'), 'error');
    }
  }

  async function copyReceiptShare(): Promise<void> {
    if (!receipt.imageUrl || !receipt.shareText) return;
    try {
      await navigator.clipboard.writeText(`${receipt.shareText}\n${receipt.imageUrl}`);
      toast(t('receipt.copied'), 'success');
    } catch {
      toast(t('receipt.error'), 'error');
    }
  }

  // === SUCCESS SCREEN (offer to send the digital receipt) ===
  if (savedTx) {
    const isDebt = savedTx.type === 'debt';
    return (
      <div className="px-5 pt-10 pb-10 min-h-dvh flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center ${isDebt ? 'bg-error-bg' : 'bg-success-bg'}`}>
            <span className={`material-symbols-outlined text-4xl ${isDebt ? 'text-error' : 'text-success'}`}>
              {isDebt ? 'add' : 'payments'}
            </span>
          </div>
          <h1 className="mt-5 font-bold text-xl text-text-primary dark:text-white">
            {t('addTransaction.savedTitle')}
          </h1>
          <p className="mt-1 text-[14px] text-text-hint">
            {savedCustomer?.name} — {formatMoney(savedTx.amount)} {currencySuffix()}
          </p>

          {receipt.generating ? (
            <p className="mt-6 text-[13px] text-text-hint flex items-center gap-2">
              <span className="material-symbols-outlined animate-spin text-lg">sync</span>
              {t('receipt.generating')}
            </p>
          ) : receipt.mode === 'bot' ? (
            <div className="mt-6 w-full max-w-sm rounded-2xl bg-success-bg p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-success text-lg">check_circle</span>
              <p className="text-[13px] font-semibold text-success-text">{t('receipt.sentToBot')}</p>
            </div>
          ) : receipt.mode === 'share' && receipt.imageUrl && receipt.shareText ? (
            <div className="mt-6 w-full max-w-sm space-y-2">
              <p className="text-[13px] text-text-hint">{t('receipt.shareReady')}</p>
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
                <button
                  onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).telegram)}
                  className="h-12 rounded-2xl bg-primary text-white text-[14px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform shadow-button"
                >
                  <span className="material-symbols-outlined text-lg">send</span>
                  {t('receipt.sendInTelegram')}
                </button>
                <button
                  onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).whatsapp)}
                  className="h-12 rounded-2xl bg-success text-white text-[14px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
                >
                  <span className="material-symbols-outlined text-lg">chat</span>
                  {t('receipt.sendInWhatsApp')}
                </button>
              </div>
              <button
                onClick={copyReceiptShare}
                className="w-full h-11 rounded-xl bg-surface-card dark:bg-dark-input text-[13px] font-medium text-text-secondary flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
              >
                <span className="material-symbols-outlined text-lg">content_copy</span>
                {t('receipt.copyLink')}
              </button>
            </div>
          ) : (
            <div className="mt-6 w-full max-w-sm space-y-3">
              <button
                onClick={handleSendReceipt}
                className="w-full h-[52px] bg-primary text-white rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform shadow-button"
              >
                <span className="material-symbols-outlined text-lg">receipt_long</span>
                {t('addTransaction.sendReceipt')}
              </button>
              <button
                onClick={() => navigate(-1)}
                className="w-full h-[52px] bg-surface-card dark:bg-dark-input text-text-secondary rounded-2xl font-semibold text-[15px] active:scale-[0.97] transition-transform"
              >
                {t('addTransaction.skipReceipt')}
              </button>
            </div>
          )}
        </div>

        {!receipt.generating && receipt.mode !== null && (
          <button
            onClick={() => navigate(-1)}
            className="w-full h-[52px] bg-surface-card dark:bg-dark-input text-text-secondary rounded-2xl font-semibold text-[15px] active:scale-[0.97] transition-transform"
          >
            {t('addTransaction.done')}
          </button>
        )}
      </div>
    );
  }

  if (loading) return <PageSkeleton />;

  if (error && customers.length === 0) {
    return (
      <div className="px-5 pt-5">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-primary mb-5 active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
          <span className="text-[14px] font-medium">{t('addTransaction.back')}</span>
        </button>
        <ErrorBanner
          message={t('addTransaction.customersLoadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      </div>
    );
  }

  return (
    <div className="px-5 pt-5 pb-32" style={{ paddingBottom: keyboardHeight + 128 }}>
      {/* First-visit hint */}
      <FirstVisitHint pageKey="add" text={t('hints.add')} className="mb-5" />

      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-primary mb-5 active:scale-[0.97] transition-transform"
      >
        <span className="material-symbols-outlined text-xl">arrow_back</span>
        <span className="text-[14px] font-medium">{t('addTransaction.back')}</span>
      </button>

      {usingCache && (
        <ErrorBanner message={t('addTransaction.usingCachedData')} className="mb-4" />
      )}

      <h1 className="font-bold text-xl text-text-primary dark:text-white mb-6">
        {type === 'debt' ? t('addTransaction.addDebtTitle') : t('addTransaction.addPaymentTitle')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Type Toggle */}
        <div className="flex bg-surface-card dark:bg-dark-card rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setType('debt')}
            className={`flex-1 py-3 rounded-xl text-[14px] font-medium transition-all active:scale-[0.97] ${
              type === 'debt'
                ? 'bg-error text-white shadow-sm'
                : 'text-text-hint'
            }`}
          >
            {t('addTransaction.debtTab')}
          </button>
          <button
            type="button"
            onClick={() => setType('payment')}
            className={`flex-1 py-3 rounded-xl text-[14px] font-medium transition-all active:scale-[0.97] ${
              type === 'payment'
                ? 'bg-primary text-white shadow-sm'
                : 'text-text-hint'
            }`}
          >
            {t('addTransaction.paymentTab')}
          </button>
        </div>

        {/* Customer Selection */}
        <div className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-3 shadow-card">
          <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
            {t('addTransaction.customerLabel')} <span className="text-error">*</span>
          </label>

          {selectedCustomer ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-[14px] font-semibold text-white">
                    {selectedCustomer.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="font-medium text-[15px] text-text-primary dark:text-white">{selectedCustomer.name}</span>
              </div>
              <button type="button" onClick={() => { setCustomerId(''); setAmount(''); }} className="text-[13px] font-medium text-primary">
                {t('addTransaction.changeCustomer')}
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-3 text-text-hint text-lg">search</span>
                <input
                  type="text"
                  placeholder={t('addTransaction.searchCustomer')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 bg-surface-card dark:bg-dark-input rounded-xl text-text-primary dark:text-white text-[14px] outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {filteredCustomers.slice(0, 10).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { setCustomerId(c.id); setSearch(''); setAmount(''); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-surface-card transition-colors text-left"
                  >
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                      <span className="text-[12px] font-semibold text-primary">{c.name.charAt(0)}</span>
                    </div>
                    <span className="text-[14px] font-medium text-text-primary dark:text-white">{c.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Amount */}
        <div className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-3 shadow-card">
          <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
            {t('addTransaction.amountLabel')} <span className="text-error">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
              className={`w-full h-14 px-4 pr-16 bg-surface-card dark:bg-dark-input rounded-xl text-text-primary dark:text-white text-[28px] font-bold tabular-nums outline-none focus:ring-2 ${
                showAmountError ? 'ring-2 ring-error/40' : 'focus:ring-primary/40'
              }`}
              required
            />
            <span className="absolute right-4 top-[18px] text-[13px] font-medium text-text-hint">{getCurrency()}</span>
          </div>
          {showAmountError && (
            <p className="text-[12px] font-medium text-error mt-1">{t('addTransaction.amountError')}</p>
          )}
          {overPayment && (
            <p className="text-[12px] font-medium text-error mt-1">
              {t('addTransaction.paymentOverDebt', { max: formatMoney(outstanding) })}
            </p>
          )}

          {/* Payment: show outstanding + debts, and cap suggestions to what is owed */}
          {type === 'payment' && selectedCustomer && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-surface-card dark:bg-dark-input px-4 py-3">
                <span className="text-[13px] font-medium text-text-secondary">{t('addTransaction.remainingDebt')}</span>
                <span className="font-bold text-[16px] tabular-nums text-primary">{formatMoney(outstanding)} {currencySuffix()}</span>
              </div>

              {activeDebts.length > 0 && (
                <div className="space-y-1.5">
                  {activeDebts.map(d => {
                    const remaining = Math.max((d.amount ?? 0) - (d.paid_amount ?? 0), 0);
                    return (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-surface-card dark:bg-dark-input px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-text-primary dark:text-white truncate">
                            {d.description || t('addTransaction.debtItem')}
                          </p>
                          <p className="text-[11px] text-text-hint">{formatDate(d.created_at)}</p>
                        </div>
                        <span className="text-[13px] font-semibold tabular-nums text-error shrink-0">
                          {formatMoney(remaining)} {currencySuffix()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {debtsLoading && (
                <p className="text-[12px] text-text-hint flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                  {t('addTransaction.loadingDebts')}
                </p>
              )}
            </div>
          )}

          {/* Quick amounts */}
          {quickChips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {quickChips.map(q => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAmount(q.toString())}
                  className="px-4 py-2.5 bg-surface-card dark:bg-dark-input rounded-lg text-[13px] font-medium tabular-nums text-text-secondary active:bg-primary active:text-white transition-colors min-h-[44px]"
                >
                  {q >= 1000000 ? `${q/1000000}M` : q >= 100000 ? `${q/1000}k` : formatMoney(q)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        <div className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-2 shadow-card">
          <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
            {t('addTransaction.descriptionLabel')}
          </label>
          <input
            type="text"
            placeholder={t('addTransaction.descriptionPlaceholder')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full h-12 px-4 bg-surface-card dark:bg-dark-input rounded-xl text-text-primary dark:text-white text-[15px] outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        {/* Offline indicator */}
        {!navigator.onLine && (
          <div className="bg-error-bg rounded-2xl p-4 flex items-center gap-3">
            <span className="material-symbols-outlined text-error">wifi_off</span>
            <p className="text-[13px] font-medium text-error-dark">{t('addTransaction.offlineWarning')}</p>
          </div>
        )}

        {/* Submit */}
        <div
          className="fixed bottom-20 left-0 right-0 px-5 py-3 bg-white/80 dark:bg-dark-bg/80 backdrop-blur-xl border-t border-border/30 dark:border-dark-border/30 z-40"
          style={keyboardHeight > 0 ? { bottom: keyboardHeight + 80 } : undefined}
        >
          <button
            type="submit"
            disabled={submitting || !canSubmit}
            className={`w-full h-[52px] rounded-2xl font-semibold text-[16px] text-white flex items-center justify-center gap-2 active:scale-[0.97] transition-all disabled:opacity-40 shadow-button ${
              type === 'debt' ? 'bg-error' : 'bg-primary'
            }`}
          >
            {submitting ? (
              <>
                <span className="material-symbols-outlined animate-spin text-lg">sync</span>
                {t('addTransaction.saving')}
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-lg">{type === 'debt' ? 'add' : 'payments'}</span>
                {type === 'debt' ? t('addTransaction.submitDebt') : t('addTransaction.submitPayment')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AddTransactionPage;
