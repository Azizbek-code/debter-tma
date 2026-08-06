import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError, Customer } from '../lib/api';
import { addPendingTransaction, getCachedCustomers } from '../lib/offline';
import { hapticNotification } from '../lib/telegram';
import { PageSkeleton, ErrorBanner, useToast, FirstVisitHint } from '../components/ui';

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !amountValid) return;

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
      } else {
        await addPendingTransaction({
          customer_id: customerId,
          type,
          amount: parsedAmount,
          description: description || undefined,
        });
      }
      hapticNotification('success');
      toast(t('toast.saved'), 'success');
      navigate(-1);
    } catch (err) {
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

  const selectedCustomer = customers.find(c => c.id === customerId);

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
              <button type="button" onClick={() => setCustomerId('')} className="text-[13px] font-medium text-primary">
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
                  className="w-full h-11 pl-10 pr-4 bg-surface-card dark:bg-dark-input rounded-xl text-text-primary dark:text-white text-[14px] outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {filteredCustomers.slice(0, 10).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { setCustomerId(c.id); setSearch(''); }}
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
                showAmountError ? 'ring-2 ring-error/40' : 'focus:ring-primary/20'
              }`}
              required
            />
            <span className="absolute right-4 top-[18px] text-[13px] font-medium text-text-hint">UZS</span>
          </div>
          {showAmountError && (
            <p className="text-[12px] font-medium text-error mt-1">{t('addTransaction.amountError')}</p>
          )}

          {/* Quick amounts */}
          <div className="flex flex-wrap gap-2">
            {[10000, 50000, 100000, 500000, 1000000].map(q => (
              <button
                key={q}
                type="button"
                onClick={() => setAmount(q.toString())}
                className="px-4 py-2.5 bg-surface-card dark:bg-dark-input rounded-lg text-[13px] font-medium tabular-nums text-text-secondary active:bg-primary active:text-white transition-colors min-h-[44px]"
              >
                {q >= 1000000 ? `${q/1000000}M` : `${q/1000}k`}
              </button>
            ))}
          </div>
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
            className="w-full h-12 px-4 bg-surface-card dark:bg-dark-input rounded-xl text-text-primary dark:text-white text-[15px] outline-none focus:ring-2 focus:ring-primary/20"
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
            disabled={submitting || !customerId || !amountValid}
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
