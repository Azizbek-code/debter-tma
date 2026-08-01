import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, DashboardData } from '../lib/api';
import { getUserName, hapticNotification } from '../lib/telegram';
import { cacheDashboard, getCachedDashboard, getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import LoadingSpinner from '../components/LoadingSpinner';

interface HomePageProps {
  onVoiceClick: () => void;
}

function HomePage({ onVoiceClick }: HomePageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    loadDashboard();
    checkPending();
  }, []);

  async function checkPending() {
    const pending = await getPendingTransactions();
    setPendingCount(pending.length);
    if (pending.length > 0 && navigator.onLine) {
      const synced = await syncPendingTransactions();
      if (synced > 0) {
        setPendingCount(prev => prev - synced);
        loadDashboard();
      }
    }
  }

  async function loadDashboard() {
    try {
      const data = await api.getDashboard();
      setDashboard(data);
      cacheDashboard(data);
    } catch {
      const cached = await getCachedDashboard();
      if (cached) setDashboard(cached);
    } finally {
      setLoading(false);
    }
  }

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="px-5 pt-6 pb-28 space-y-6">
      {/* Pending Sync Banner */}
      {pendingCount > 0 && (
        <div className="bg-error-bg rounded-2xl px-4 py-3 flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-error text-lg">sync_problem</span>
            <span className="text-[13px] font-medium text-error-dark">{t('home.pendingSync', { count: pendingCount })}</span>
          </div>
          {navigator.onLine && (
            <button onClick={checkPending} className="text-[13px] font-semibold text-error">
              {t('home.syncNow')}
            </button>
          )}
        </div>
      )}

      {/* Greeting */}
      <div>
        <p className="text-[15px] text-text-hint">{t('home.greeting', { name: getUserName() })}</p>
        <p className="text-[13px] text-text-hint mt-0.5">{t('home.debtStatus')}</p>
      </div>

      {/* Main Balance Card */}
      <section className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-card">
        <p className="text-[13px] text-text-hint font-medium uppercase tracking-wider mb-2">{t('home.debtStatus')}</p>
        <p className="font-bold text-[36px] text-text-primary dark:text-white leading-tight tabular-nums animate-count-up">
          {dashboard ? formatMoney(dashboard.total_debt) : '0'}
          <span className="text-[15px] text-text-hint font-normal ml-1.5">UZS</span>
        </p>

        <div className="flex gap-8 mt-5 pt-5 border-t border-border/50 dark:border-dark-border/50">
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('home.paid')}</p>
            <p className="font-semibold text-[17px] text-success tabular-nums mt-0.5">
              {dashboard ? formatMoney(dashboard.total_paid) : '0'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('home.customers')}</p>
            <p className="font-semibold text-[17px] text-text-primary dark:text-white tabular-nums mt-0.5">
              {dashboard?.customer_count ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Voice Button */}
      <section className="flex flex-col items-center py-5">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/8 rounded-full w-[88px] h-[88px] -m-2 animate-pulse" />
          <button
            onClick={() => { hapticNotification('success'); onVoiceClick(); }}
            className="relative z-10 w-20 h-20 rounded-full bg-primary flex items-center justify-center shadow-button active:scale-[0.97] transition-transform"
          >
            <span className="material-symbols-outlined text-white text-3xl fill-1">mic</span>
          </button>
        </div>
        <p className="text-[15px] font-semibold text-text-primary dark:text-white mt-4">{t('home.voiceInput')}</p>
        <p className="text-[13px] text-text-hint mt-0.5">{t('home.voiceHint')}</p>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate('/add?type=debt')}
          className="flex items-center gap-3 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-error-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-xl">add</span>
          </div>
          <div className="text-left">
            <p className="font-medium text-[14px] text-text-primary dark:text-white">{t('home.addDebt')}</p>
            <p className="text-[11px] text-text-hint">{t('home.newDebt')}</p>
          </div>
        </button>

        <button
          onClick={() => navigate('/add?type=payment')}
          className="flex items-center gap-3 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-success-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-success text-xl">payments</span>
          </div>
          <div className="text-left">
            <p className="font-medium text-[14px] text-text-primary dark:text-white">{t('home.payment')}</p>
            <p className="text-[11px] text-text-hint">{t('home.addPayment')}</p>
          </div>
        </button>
      </section>

      {/* Recent Activity */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-[17px] text-text-primary dark:text-white">{t('home.recentActions')}</h2>
          <button onClick={() => navigate('/customers')} className="text-[13px] font-medium text-primary">
            {t('home.viewAll')}
          </button>
        </div>

        <div>
          {dashboard && dashboard.today_transactions === 0 ? (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-8 text-center shadow-card">
              <span className="material-symbols-outlined text-text-hint/50 text-3xl">receipt_long</span>
              <p className="text-[14px] text-text-hint mt-2">{t('home.noActionsToday')}</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-5 text-center shadow-card">
              <p className="font-bold text-[28px] text-primary tabular-nums animate-count-up">
                {dashboard?.today_transactions ?? 0}
              </p>
              <p className="text-[13px] text-text-hint mt-1">{t('home.todayActions')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
