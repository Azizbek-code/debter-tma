import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer } from '../lib/api';
import { hapticSelection } from '../lib/telegram';
import { cacheCustomers, getCachedCustomers } from '../lib/offline';
import { formatPhoneDisplay } from '../lib/phone';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorState from '../components/ErrorState';

function CustomersPage() {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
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
    } catch {
      const cached = await getCachedCustomers();
      if (cached.length > 0) {
        setCustomers(cached);
        setError(false);
      } else {
        setError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleCustomerClick(customer: Customer) {
    hapticSelection();
    navigate(`/customers/${customer.id}`);
  }

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search)
  );

  const totalDebt = customers.reduce((sum, c) => sum + c.total_debt, 0);
  const activeCount = customers.filter(c => c.total_debt > 0).length;

  if (loading) return <LoadingSpinner />;

  return (
    <div className="px-5 pt-5 pb-28">
      {/* Search Input */}
      <div className="relative mb-4">
        <span className="material-symbols-outlined absolute left-4 top-3.5 text-text-hint text-xl">search</span>
        <input
          type="text"
          placeholder={t('customers.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-12 pl-12 pr-4 rounded-2xl bg-surface-card dark:bg-dark-card text-text-primary dark:text-white placeholder:text-text-hint text-[15px] outline-none focus:ring-2 focus:ring-primary/20 transition-all"
        />
      </div>

      {/* Stats Chips */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        <div className="flex-shrink-0 px-4 py-2.5 bg-white dark:bg-dark-card rounded-2xl shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.total')}</p>
          <p className="font-bold text-[16px] text-primary tabular-nums mt-0.5">{customers.length}</p>
        </div>
        <div className="flex-shrink-0 px-4 py-2.5 bg-white dark:bg-dark-card rounded-2xl shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.active')}</p>
          <p className="font-bold text-[16px] text-error tabular-nums mt-0.5">{activeCount}</p>
        </div>
        <div className="flex-shrink-0 px-4 py-2.5 bg-white dark:bg-dark-card rounded-2xl shadow-card border border-border/20 dark:border-dark-border/20">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('customers.totalDebt')}</p>
          <p className="font-bold text-[16px] text-text-primary dark:text-white tabular-nums mt-0.5">{formatMoney(totalDebt)}</p>
        </div>
      </div>

      {/* Add Customer Button */}
      <button
        onClick={() => navigate('/add-customer')}
        className="w-full flex items-center justify-center gap-2 py-3.5 mb-5 border border-dashed border-primary/30 rounded-2xl text-primary font-medium text-[14px] bg-primary/10 dark:bg-primary/15 active:scale-[0.98] transition-transform"
      >
        <span className="material-symbols-outlined text-lg">person_add</span>
        {t('customers.addNew')}
      </button>

      {/* Customer List */}
      {error && customers.length === 0 ? (
        <ErrorState
          message="Mijozlar ro'yxatini yuklashda xatolik yuz berdi"
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : (
        <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <span className="material-symbols-outlined text-text-hint/40 text-4xl">person_search</span>
            <p className="text-text-hint text-[14px] mt-3">{t('customers.notFound')}</p>
          </div>
        ) : (
          filtered.map((customer) => {
            const avatarColors = ['#4A90E2', '#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#06B6D4', '#EF4444'];
            const colorIdx = customer.name.charCodeAt(0) % avatarColors.length;
            return (
              <button
                key={customer.id}
                onClick={() => handleCustomerClick(customer)}
                className="w-full flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.98] transition-transform shadow-card"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: avatarColors[colorIdx] }}
                  >
                    <span className="text-[14px] font-semibold text-white">
                      {customer.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-[15px] text-text-primary dark:text-white">{customer.name}</p>
                    {customer.phone && (
                      <p className="text-[13px] text-text-hint mt-0.5">{formatPhoneDisplay(customer.phone)}</p>
                    )}
                  </div>
                </div>
                <div className="text-right flex items-center gap-2">
                  <div>
                    <p className={`font-bold text-[15px] tabular-nums ${customer.total_debt > 0 ? 'text-error' : 'text-success'}`}>
                      {formatMoney(customer.total_debt)}
                    </p>
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                      customer.total_debt > 0
                        ? 'bg-error-bg text-error-dark'
                        : 'bg-success-bg text-success-text'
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
