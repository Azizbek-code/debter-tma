import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer } from '../lib/api';
import { hapticSelection } from '../lib/telegram';
import { cacheCustomers, getCachedCustomers } from '../lib/offline';
import { formatPhoneDisplay } from '../lib/phone';
import { formatMoney } from '../lib/format';
import { currencySuffix } from '../lib/currency';
import { Avatar, PageSkeleton, ErrorBanner, FirstVisitHint } from '../components/ui';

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
    <div className="min-h-dvh pb-28" style={{ background: '#EDEAE0' }}>
      <div className="px-5 pt-4 space-y-4 max-w-lg mx-auto">
        <FirstVisitHint pageKey="customers" text={t('hints.customers')} />

        {/* Search Input */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-4 top-3.5 text-ink-faint text-xl">search</span>
          <input
            type="text"
            placeholder={t('customers.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 rounded-2xl text-ink placeholder:text-ink-faint text-[15px] outline-none focus:ring-2 focus:ring-teal-700/20 transition-all"
            style={{ background: '#F7F6F1' }}
          />
        </div>

        {usingCache && (
          <ErrorBanner message={t('addTransaction.usingCachedData')} />
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl px-3 py-3 shadow-card border" style={{ borderColor: '#E4E1D6' }}>
            <p className="text-[10px] text-ink-faint uppercase tracking-wider font-medium">{t('customers.total')}</p>
            <p className="font-display font-bold text-[20px] text-ink tabular-nums mt-0.5">{customers.length}</p>
          </div>
          <div className="bg-white rounded-2xl px-3 py-3 shadow-card border" style={{ borderColor: '#E4E1D6' }}>
            <p className="text-[10px] text-ink-faint uppercase tracking-wider font-medium">{t('customers.active')}</p>
            <p className="font-display font-bold text-[20px] text-owed tabular-nums mt-0.5">{activeCount}</p>
          </div>
          <div className="bg-white rounded-2xl px-3 py-3 shadow-card border" style={{ borderColor: '#E4E1D6' }}>
            <p className="text-[10px] text-ink-faint uppercase tracking-wider font-medium">{t('customers.totalDebt')}</p>
            <p className="font-display font-bold text-[14px] text-ink tabular-nums mt-0.5 truncate">
              {formatMoney(totalDebt)} <span className="text-[10px]">{currencySuffix()}</span>
            </p>
          </div>
        </div>

        {/* Add Customer Button */}
        <button onClick={() => navigate('/add-customer')}
          className="w-full flex items-center justify-center gap-2 py-3.5 border border-dashed rounded-2xl text-teal-700 font-medium text-[14px] active:scale-[0.98] transition-transform"
          style={{ borderColor: '#14505E40', background: '#14505E08' }}>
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
              <div className="bg-white rounded-2xl p-8 text-center shadow-card">
                <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3" style={{ background: '#E7F1F0' }}>
                  <span className="material-symbols-outlined text-teal-500 text-2xl">person_search</span>
                </div>
                <p className="text-[14px] text-ink-soft">{t('customers.notFound')}</p>
              </div>
            ) : (
              filtered.map((customer) => (
                <button
                  key={customer.id}
                  onClick={() => handleCustomerClick(customer)}
                  className="w-full flex items-center justify-between p-3.5 bg-white rounded-2xl active:scale-[0.98] transition-transform shadow-card border"
                  style={{ borderColor: '#E4E1D6' }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={customer.name} size="md" />
                    <div className="text-left min-w-0">
                      <p className="font-bold text-[16px] text-ink truncate">{customer.name}</p>
                      {customer.phone && (
                        <p className="text-[12px] text-ink-faint mt-0.5">{formatPhoneDisplay(customer.phone)}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-2 shrink-0">
                    <div>
                      <p className={`font-display font-bold text-[16px] tabular-nums ${customer.total_debt > 0 ? 'text-owed' : 'text-paid'}`}>
                        {formatMoney(customer.total_debt)}
                      </p>
                      <span className={`inline-block mt-0.5 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        customer.total_debt > 0 ? 'text-owed' : 'text-paid'
                      }`}
                        style={{ background: customer.total_debt > 0 ? '#FBE6E2' : '#E4F2E7' }}>
                        {customer.total_debt > 0 ? t('customers.debt') : t('customers.settled')}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default CustomersPage;
