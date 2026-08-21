import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError, Customer, Transaction, handleLimitError } from '../lib/api';
import { addPendingTransaction, getCachedCustomers } from '../lib/offline';
import { hapticNotification } from '../lib/telegram';
import { formatMoney, formatDate } from '../lib/format';
import { currencySuffix, getCurrency } from '../lib/currency';
import { useDigitalReceipt } from '../lib/useDigitalReceipt';
import { buildShareLinks, openReceiptShare } from '../lib/receipt';
import { writeText } from '../lib/clipboard';
import { ReceiptItem } from '../components/ReceiptTemplate';
import { Card, ErrorBanner, useToast } from '../components/ui';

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
  const searchRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  function formatWithDots(raw: string): string {
    if (!raw) return '';
    return raw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function handleAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    // current displayed value (may contain dots)
    const displayed = el.value;
    // count digits before cursor to preserve caret position
    const cursorPos = el.selectionStart ?? displayed.length;
    const digitsBeforeCursor = (displayed.slice(0, cursorPos).match(/\d/g) || []).length;

    // extract raw digits
    const raw = displayed.replace(/[^0-9]/g, '');
    setAmount(raw);

    // compute new formatted string and new cursor position
    const newFormatted = formatWithDots(raw);
    let newPos = 0;
    if (digitsBeforeCursor === 0) {
      newPos = 0;
    } else {
      let digitsCount = 0;
      for (let i = 0; i < newFormatted.length; i++) {
        if (/\d/.test(newFormatted[i])) digitsCount++;
        if (digitsCount >= digitsBeforeCursor) { newPos = i + 1; break; }
      }
      if (digitsCount < digitsBeforeCursor) newPos = newFormatted.length;
    }

    // set selection after render
    requestAnimationFrame(() => {
      const input = amountRef.current;
      if (input) {
        try { input.setSelectionRange(newPos, newPos); } catch {}
      }
    });
  }

  useEffect(() => {
    loadCustomers();
  }, [reloadKey]);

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

    const parsedAmt = parseInt(amount, 10);

    setSubmitting(true);
    try {
      if (navigator.onLine) {
        await api.addTransaction({
          customer_id: customerId,
          type,
          amount: parsedAmt,
          description: description || undefined,
        });
        hapticNotification('success');
        setSavedTx({
          customerId,
          type,
          amount: parsedAmt,
          description: description || undefined,
        });
      } else {
        await addPendingTransaction({
          customer_id: customerId,
          type,
          amount: parsedAmt,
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
        amount: parsedAmt,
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
      await writeText(`${receipt.shareText}\n${receipt.imageUrl}`);
      toast(t('receipt.copied'), 'success');
    } catch {
      toast(t('receipt.error'), 'error');
    }
  }

  // === SUCCESS SCREEN ===
  if (savedTx) {
    const isDebt = savedTx.type === 'debt';
    return (
      <div className="min-h-dvh bg-surface-bg page-transition">
        <div className="px-5 pt-12 pb-10 flex flex-col items-center text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${isDebt ? 'bg-owed/10' : 'bg-paid/10'}`}>
            <span className={`material-symbols-outlined text-[40px] ${isDebt ? 'text-owed' : 'text-paid'}`}>
              {isDebt ? 'add' : 'payments'}
            </span>
          </div>

          <h1 className="font-display font-bold text-[22px] text-ink">
            {t('addTransaction.savedTitle')}
          </h1>
          <p className="mt-2 text-[15px] text-ink-soft">
            {savedCustomer?.name} — {formatMoney(savedTx.amount)} {currencySuffix()}
          </p>

          {receipt.generating ? (
            <p className="mt-8 text-[13px] text-ink-faint flex items-center gap-2">
              <span className="material-symbols-outlined animate-spin text-lg">sync</span>
              {t('receipt.generating')}
            </p>
          ) : receipt.mode === 'bot' ? (
            <div className="mt-8 w-full max-w-sm rounded-2xl bg-paid-bg p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-paid text-lg">check_circle</span>
              <p className="text-[13px] font-semibold text-success-text">{t('receipt.sentToBot')}</p>
            </div>
          ) : receipt.mode === 'share' && receipt.imageUrl && receipt.shareText ? (
            <div className="mt-8 w-full max-w-sm space-y-3">
              <p className="text-[13px] text-ink-faint">{t('receipt.shareReady')}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).telegram)}
                  className="h-12 rounded-2xl bg-primary text-white text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.97] transition-transform shadow-button"
                >
                  <span className="material-symbols-outlined text-lg">send</span>
                  {t('receipt.sendInTelegram')}
                </button>
                <button
                  onClick={() => openReceiptShare(buildShareLinks(receipt.imageUrl!, receipt.shareText!).whatsapp)}
                  className="h-12 rounded-2xl bg-paid text-white text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.97] transition-transform"
                >
                  <span className="material-symbols-outlined text-lg">chat</span>
                  {t('receipt.sendInWhatsApp')}
                </button>
              </div>
              <button
                onClick={copyReceiptShare}
                className="w-full h-11 rounded-xl bg-surface-muted text-[13px] font-medium text-ink-soft flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
              >
                <span className="material-symbols-outlined text-lg">content_copy</span>
                {t('receipt.copyLink')}
              </button>
            </div>
          ) : (
            <div className="mt-8 w-full max-w-sm space-y-3">
              <button
                onClick={handleSendReceipt}
                className="w-full h-[52px] bg-primary text-white rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 active:scale-[0.97] transition-transform shadow-button"
              >
                <span className="material-symbols-outlined text-lg">receipt_long</span>
                {t('addTransaction.sendReceipt')}
              </button>
              <button
                onClick={() => navigate(-1)}
                className="w-full h-[52px] bg-surface-card text-ink-soft rounded-2xl font-semibold text-[15px] active:scale-[0.97] transition-transform border border-border"
              >
                {t('addTransaction.skipReceipt')}
              </button>
            </div>
          )}
        </div>

        {!receipt.generating && receipt.mode !== null && (
          <div className="px-5 pb-10">
            <button
              onClick={() => navigate(-1)}
              className="w-full h-[52px] bg-surface-card text-ink-soft rounded-2xl font-semibold text-[15px] active:scale-[0.97] transition-transform border border-border"
            >
              {t('addTransaction.done')}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-surface-bg page-transition">
        <div className="px-5 pt-5 space-y-4">
          <div className="skeleton h-10 w-32 rounded-xl" />
          <div className="skeleton h-12 w-full rounded-2xl" />
          <div className="bg-white rounded-2xl p-5 space-y-4 shadow-card">
            <div className="skeleton h-4 w-20 rounded-lg" />
            <div className="skeleton h-12 w-full rounded-xl" />
          </div>
          <div className="bg-white rounded-2xl p-5 space-y-4 shadow-card">
            <div className="skeleton h-4 w-20 rounded-lg" />
            <div className="skeleton h-14 w-full rounded-xl" />
            <div className="flex gap-2">
              {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 w-20 rounded-lg" />)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error && customers.length === 0) {
    return (
      <div className="min-h-dvh bg-surface-bg page-transition">
        <div className="px-5 pt-5">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-primary mb-6 active:scale-[0.97] transition-transform"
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
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-surface-bg page-transition">
      <div className="px-5 pt-5 pb-32" style={{ paddingBottom: keyboardHeight + 128 }}>
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-primary mb-5 active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined text-xl">arrow_back</span>
          <span className="text-[14px] font-medium">{t('addTransaction.back')}</span>
        </button>

        {usingCache && (
          <ErrorBanner message={t('addTransaction.usingCachedData')} className="mb-4" />
        )}

        {/* Tab Selector — clean pills */}
        <div className="flex items-center bg-surface-muted rounded-2xl p-1 mb-6">
          <button
            type="button"
            onClick={() => setType('debt')}
            className={`flex-1 py-3 rounded-xl text-[14px] font-semibold transition-all duration-200 ${
              type === 'debt'
                ? 'bg-surface-card text-owed shadow-card'
                : 'text-ink-faint'
            }`}
          >
            {t('addTransaction.debtTab')}
          </button>
          <button
            type="button"
            onClick={() => setType('payment')}
            className={`flex-1 py-3 rounded-xl text-[14px] font-semibold transition-all duration-200 ${
              type === 'payment'
                ? 'bg-surface-card text-primary shadow-card'
                : 'text-ink-faint'
            }`}
          >
            {t('addTransaction.paymentTab')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Card */}
          <Card>
            <label className="text-[11px] font-semibold text-ink-faint uppercase tracking-widest">
              {t('addTransaction.customerLabel')} <span className="text-owed">*</span>
            </label>

            {selectedCustomer ? (
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shrink-0">
                    <span className="text-[15px] font-bold text-white">
                      {selectedCustomer.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-[15px] text-ink truncate">{selectedCustomer.name}</p>
                    {selectedCustomer.phone && (
                      <p className="text-[12px] text-ink-faint mt-0.5">{selectedCustomer.phone}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setCustomerId(''); setAmount(''); setSearch(''); }}
                  className="shrink-0 text-[13px] font-semibold text-primary px-3 py-1.5 rounded-lg bg-primary/10 active:scale-[0.97] transition-transform"
                >
                  {t('addTransaction.changeCustomer')}
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint text-xl">search</span>
                  <input
                    ref={searchRef}
                    type="text"
                    placeholder={t('addTransaction.searchCustomer')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full h-11 pl-11 pr-4 bg-surface-input rounded-xl text-ink text-[14px] outline-none focus:ring-2 focus:ring-primary/30 transition-all placeholder:text-ink-faint"
                    autoFocus
                  />
                </div>
                <div className="max-h-44 overflow-y-auto -mx-1">
                  {filteredCustomers.length === 0 ? (
                    <p className="text-center text-[13px] text-ink-faint py-4">
                      {t('addTransaction.noCustomers')}
                    </p>
                  ) : (
                    filteredCustomers.slice(0, 8).map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => { setCustomerId(c.id); setSearch(''); setAmount(''); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-surface-muted transition-colors text-left"
                      >
                        <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-[13px] font-bold text-primary">{c.name.charAt(0)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium text-ink truncate">{c.name}</p>
                          {c.phone && <p className="text-[11px] text-ink-faint">{c.phone}</p>}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </Card>

          {/* Amount Card */}
          <Card>
            <label className="text-[11px] font-semibold text-ink-faint uppercase tracking-widest">
              {t('addTransaction.amountLabel')} <span className="text-owed">*</span>
            </label>

            <div className="relative mt-3">
              <input
                ref={amountRef}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="0"
                value={formatWithDots(amount)}
                onChange={handleAmountChange}
                className={`w-full h-16 px-5 pr-20 bg-surface-input rounded-2xl text-ink text-[32px] font-bold tabular-nums outline-none transition-all placeholder:text-ink-faint/50 ${
                  showAmountError || overPayment
                    ? 'ring-2 ring-owed/40'
                    : 'focus:ring-2 focus:ring-primary/30'
                }`}
                required
              />
              <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[14px] font-semibold text-ink-faint select-none">
                {getCurrency()}
              </span>
            </div>

            {showAmountError && (
              <p className="text-[12px] font-medium text-owed mt-2 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm">error</span>
                {t('addTransaction.amountError')}
              </p>
            )}
            {overPayment && (
              <p className="text-[12px] font-medium text-owed mt-2 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm">warning</span>
                {t('addTransaction.paymentOverDebt', { max: formatMoney(outstanding) })}
              </p>
            )}

            {/* Payment: outstanding + debts */}
            {type === 'payment' && selectedCustomer && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-primary/5 px-4 py-3 border border-primary/10">
                  <span className="text-[13px] font-medium text-ink-soft">{t('addTransaction.remainingDebt')}</span>
                  <span className="font-bold text-[16px] tabular-nums text-primary">{formatMoney(outstanding)} {currencySuffix()}</span>
                </div>

                {activeDebts.length > 0 && (
                  <div className="space-y-1.5">
                    {activeDebts.map(d => {
                      const remaining = Math.max((d.amount ?? 0) - (d.paid_amount ?? 0), 0);
                      return (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-surface-input px-3.5 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-ink truncate">
                              {d.description || t('addTransaction.debtItem')}
                            </p>
                            <p className="text-[11px] text-ink-faint mt-0.5">{formatDate(d.created_at)}</p>
                          </div>
                          <span className="text-[13px] font-bold tabular-nums text-owed shrink-0">
                            {formatMoney(remaining)} {currencySuffix()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {debtsLoading && (
                  <p className="text-[12px] text-ink-faint flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                    {t('addTransaction.loadingDebts')}
                  </p>
                )}
              </div>
            )}

            {/* Quick chips */}
            {quickChips.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {quickChips.map(q => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setAmount(q.toString())}
                    className={`px-3.5 py-2 rounded-xl text-[13px] font-semibold tabular-nums transition-all active:scale-95 min-h-[40px] ${
                      parseInt(amount) === q
                        ? 'bg-primary text-white shadow-button'
                        : 'bg-surface-muted text-ink-soft active:bg-primary active:text-white'
                    }`}
                  >
                    {q >= 1000000 ? `${q / 1000000}M` : q >= 100000 ? `${q / 1000}k` : formatMoney(q)}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Description Card */}
          <Card>
            <label className="text-[11px] font-semibold text-ink-faint uppercase tracking-widest">
              {t('addTransaction.descriptionLabel')}
            </label>
            <input
              type="text"
              placeholder={t('addTransaction.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-12 px-4 mt-3 bg-surface-input rounded-xl text-ink text-[15px] outline-none focus:ring-2 focus:ring-primary/30 transition-all placeholder:text-ink-faint"
            />
          </Card>

          {/* Offline indicator */}
          {!navigator.onLine && (
            <div className="bg-owed-bg rounded-2xl p-4 flex items-center gap-3">
              <span className="material-symbols-outlined text-owed">wifi_off</span>
              <p className="text-[13px] font-medium text-owed-dark">{t('addTransaction.offlineWarning')}</p>
            </div>
          )}
        </form>
      </div>

      {/* Submit — fixed bottom */}
      <div
        className="fixed bottom-20 left-0 right-0 px-5 py-3 bg-white/90 backdrop-blur-xl border-t border-border z-40"
        style={keyboardHeight > 0 ? { bottom: keyboardHeight + 80 } : undefined}
      >
        <button
          type="submit"
          onClick={handleSubmit}
          disabled={submitting || !canSubmit}
          className="w-full h-[52px] rounded-2xl font-semibold text-[16px] text-white flex items-center justify-center gap-2.5 active:scale-[0.97] transition-all disabled:opacity-40 shadow-button bg-primary"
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
    </div>
  );
}

export default AddTransactionPage;
