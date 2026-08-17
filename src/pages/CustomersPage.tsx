import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer } from '../lib/api';
import { hapticSelection } from '../lib/telegram';
import { cacheCustomers, getCachedCustomers } from '../lib/offline';
import { formatPhoneDisplay } from '../lib/phone';
import { formatMoney } from '../lib/format';
import { currencySuffix } from '../lib/currency';
import { PageSkeleton, ErrorBanner, FirstVisitHint } from '../components/ui';

type FilterTab = 'all' | 'debtors' | 'settled';

function CustomersPage() {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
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

  const searched = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search)
  );

  const filtered = searched.filter((c) => {
    if (activeTab === 'debtors') return c.total_debt > 0;
    if (activeTab === 'settled') return c.total_debt === 0;
    return true;
  });

  const debtorCount = customers.filter((c) => c.total_debt > 0).length;
  const settledCount = customers.filter((c) => c.total_debt === 0).length;

  if (loading) return <PageSkeleton />;

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: t('customers.tabAll', 'Barchasi'), count: customers.length },
    { key: 'debtors', label: t('customers.tabDebtors', 'Qarzdorlar'), count: debtorCount },
    { key: 'settled', label: t('customers.tabSettled', 'Qarzsiz'), count: settledCount },
  ];

  return (
    <div className="min-h-dvh pb-28" style={{ background: '#EDEAE0' }}>
      <div className="max-w-lg mx-auto">
        <FirstVisitHint pageKey="customers" text={t('hints.customers')} />

        {/* Header */}
        <div className="px-5 pt-4 pb-1 flex items-center justify-between">
          <h1 className="font-display font-bold text-[22px] text-ink">{t('customers.title', 'Mijozlar')}</h1>
          <button
            onClick={() => navigate('/add-customer')}
            className="flex items-center gap-1 px-4 py-2 rounded-full text-[14px] font-semibold text-white active:scale-[0.97] transition-transform"
            style={{ background: '#14505E' }}
          >
            <span className="material-symbols-outlined text-[18px] leading-none">add</span>
            {t('customers.new', 'Yangi')}
          </button>
        </div>

        {/* Subtitle */}
        <p className="px-5 pb-3 text-[13px] text-ink-faint">
          {t('customers.customerCount', { count: customers.length })}
        </p>

        {usingCache && (
          <div className="px-5">
            <ErrorBanner message={t('addTransaction.usingCachedData')} />
          </div>
        )}

        {/* Search */}
        <div className="px-5 pb-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint text-xl pointer-events-none">search</span>
            <input
              type="text"
              placeholder={t('customers.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-11 pr-4 rounded-xl text-ink placeholder:text-ink-faint text-[14px] outline-none focus:ring-2 focus:ring-teal-700/20 transition-all"
              style={{ background: '#F7F6F1' }}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-5 pb-3 flex gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all active:scale-[0.97] ${
                activeTab === tab.key
                  ? 'text-white'
                  : 'text-ink-soft'
              }`}
              style={{
                background: activeTab === tab.key ? '#14505E' : '#F7F6F1',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Customer List */}
        {error && customers.length === 0 ? (
          <div className="px-5">
            <ErrorBanner
              message={t('customers.loadError')}
              onRetry={() => setReloadKey((k) => k + 1)}
              retryLabel={t('common.retry')}
            />
          </div>
        ) : (
          <div className="mx-5 bg-white rounded-2xl overflow-hidden" style={{ border: '1px solid #E4E1D6' }}>
            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3" style={{ background: '#E7F1F0' }}>
                  <span className="material-symbols-outlined text-teal-600 text-2xl">person_search</span>
                </div>
                <p className="text-[14px] text-ink-faint">{t('customers.notFound')}</p>
              </div>
            ) : (
              filtered.map((customer, index) => (
                <button
                  key={customer.id}
                  onClick={() => handleCustomerClick(customer)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 active:bg-black/[0.03] transition-colors text-left"
                  style={{
                    borderBottom: index < filtered.length - 1 ? '1px solid #F0EDE5' : 'none',
                  }}
                >
                  {/* Avatar */}
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-[14px] shrink-0 select-none"
                    style={{ background: '#14505E' }}
                  >
                    {customer.name.charAt(0).toUpperCase()}
                  </span>

                  {/* Name & Phone */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[15px] text-ink truncate leading-tight">{customer.name}</p>
                    {customer.phone && (
                      <p className="text-[12px] text-ink-faint mt-0.5 truncate">{formatPhoneDisplay(customer.phone)}</p>
                    )}
                  </div>

                  {/* Amount */}
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-semibold text-[15px] tabular-nums ${
                        customer.total_debt > 0 ? 'text-red-500' : 'text-emerald-600'
                      }`}
                    >
                      {formatMoney(customer.total_debt)}
                    </p>
                    {customer.total_debt > 0 && (
                      <p className="text-[10px] text-red-400 mt-0.5">{currencySuffix()}</p>
                    )}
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
