import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer } from '../lib/api';
import { hapticSelection } from '../lib/telegram';
import { cacheCustomers, getCachedCustomers } from '../lib/offline';
import { formatPhoneDisplay } from '../lib/phone';
import { formatMoney } from '../lib/format';
import { Avatar, PageSkeleton, ErrorBanner, EmptyState, FirstVisitHint } from '../components/ui';

function CustomersPage() {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [usingCache, setUsingCache] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadCustomers() {
    try {
      setLoading(true);
      const data = await api.getCustomers();
      setCustomers(data);
      cacheCustomers(data);
      setError(false);
      setUsingCache(false);
    } catch {
      const cached = await getCachedCustomers();
      if (cached.length > 0) {
        setCustomers(cached);
        setError(false);
        setUsingCache(true);
      } else {
        setError(true);
        setUsingCache(false);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleCustomerClick(customer: Customer) {
    hapticSelection();
    navigate(`/customers/${customer.id}`);
  }

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search)
  );

  const totalDebt = customers.reduce((sum, c) => sum + c.total_debt, 0);
  const activeCount = customers.filter(c => c.total_debt > 0).length;

  if (loading) return <PageSkeleton />;

  return (
    <div className="px-5 pt-5 pb-28">
      {/* First-visit hint */}
      <FirstVisitHint pageKey="customers" text={t('hints.customers')} className="mb-4" />

      {/* Search Input */}
      <div className="relative mb-4">
        <span className="material-symbols-outlined absolute left-4 top-3.5 text-text-hint text-xl">search</span>
        <input
          type="text"
          placeholder={t('customers.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-12 pl-12 pr-4 rounded-2xl bg-surface-muted dark:bg-dark-input text-text-primary dark:text-white placeholder:text-text-hint text-[15px] outline-none focus:ring-2 focus:ring-primary/20 transition-all"
        />
      </div>

      {usingCache && (
        <ErrorBanner message={t('addTransaction.usingCachedData')} className="mb-4" />
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl px-3 py-3 shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.total')}</p>
          <p className="font-bold text-[20px] text-text-primary dark:text-white tabular-nums mt-0.5">{customers.length}</p>
        </div>
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl px-3 py-3 shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.active')}</p>
          <p className="font-bold text-[20px] text-error tabular-nums mt-0.5">{activeCount}</p>
        </div>
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl px-3 py-3 shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.totalDebt')}</p>
          <p className="font-bold text-[14px] text-text-primary dark:text-white tabular-nums mt-0.5 truncate">{formatMoney(totalDebt)}</p>
        </div>
      </div>

      {/* Add Customer Button */}
      <button
        onClick={() => navigate('/add-customer')}
        className="w-full flex items-center justify-center gap-2 py-3.5 mb-5 border border-dashed border-primary/40 rounded-2xl text-primary font-medium text-[14px] bg-surface-muted dark:bg-primary/15 active:scale-[0.98] transition-transform"
      >
        <span className="material-symbols-outlined text-lg">person_add</span>
        + {t('customers.addNew')}
      </button>

      {/* Customer List */}
      {error && customers.length === 0 ? (
        <ErrorBanner
          message={t('customers.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      ) : (
        <div className="space-y-2">
        {filtered.length === 0 ? (
          <EmptyState icon="person_search" title={t('customers.notFound')} />
        ) : (
          filtered.map((customer) => {
            return (
              <button
                key={customer.id}
                onClick={() => handleCustomerClick(customer)}
                className="w-full flex items-center justify-between p-3.5 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.98] transition-transform shadow-card"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={customer.name} size="md" />
                  <div className="text-left min-w-0">
                    <p className="font-bold text-[16px] text-text-primary dark:text-white truncate">{customer.name}</p>
                    {customer.phone && (
                      <p className="text-[12px] text-text-hint mt-0.5">{formatPhoneDisplay(customer.phone)}</p>
                    )}
                  </div>
                </div>
                <div className="text-right flex items-center gap-2 shrink-0">
                  <div>
                    <p className={`font-bold text-[16px] tabular-nums ${customer.total_debt > 0 ? 'text-error' : 'text-success'}`}>
                      {formatMoney(customer.total_debt)}
                    </p>
                    <span className={`inline-block mt-0.5 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                      customer.total_debt > 0
                        ? 'bg-error/10 text-error'
                        : 'bg-success/10 text-success-text'
                    }`}>
                      {customer.total_debt > 0 ? t('customers.debt') : t('customers.settled')}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
                </div>
              </button>
            );
          })
        )}
        </div>
      )}
    </div>
  );
}

export default CustomersPage;

