import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, Customer, Transaction } from '../lib/api';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorState from '../components/ErrorState';

function CustomerDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (id) {
      setError(false);
      loadData(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, reloadKey]);

  async function loadData(customerId: string) {
    try {
      setLoading(true);
      const detail = await api.getCustomerDetail(customerId);
      setCustomer(detail);
      setTransactions(detail.transactions || []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  function formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return t('customerDetail.today');
    if (diffDays === 1) return t('customerDetail.yesterday');
    if (diffDays < 7) return t('customerDetail.daysAgo', { days: diffDays });
    return date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
  }

  async function handleInvite() {
    if (!id) return;
    try {
      await api.inviteCustomer(id);
      alert(t('customerDetail.inviteSent') || 'Taklif yuborildi!');
    } catch (err: any) {
      alert(err.message || 'Xatolik yuz berdi');
    }
  }

  if (loading) return <LoadingSpinner />;

  if (!customer) {
    if (error) {
      return (
        <ErrorState
          message="Mijoz ma'lumotlarini yuklashda xatolik yuz berdi"
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      );
    }
    return (
      <div className="px-5 pt-12 text-center">
        <span className="material-symbols-outlined text-text-hint/40 text-4xl">person_off</span>
        <p className="text-text-hint text-[14px] mt-3">{t('customerDetail.customerNotFound')}</p>
      </div>
    );
  }

  return (
    <div className="px-5 pt-5 pb-28">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-primary mb-5 active:scale-[0.97] transition-transform"
      >
        <span className="material-symbols-outlined text-xl">arrow_back</span>
        <span className="text-[14px] font-medium">{t('customerDetail.back')}</span>
      </button>

      {/* Customer Header Card */}
      <section className="bg-white dark:bg-dark-card rounded-3xl p-6 mb-5 shadow-card">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
            <span className="text-xl font-semibold text-white">
              {customer.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <h1 className="font-bold text-xl text-text-primary dark:text-white">{customer.name}</h1>
            {customer.phone && (
              <p className="text-[14px] text-text-hint mt-0.5">{customer.phone}</p>
            )}
          </div>
        </div>

        {/* Debt Summary */}
        <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-border/50 dark:border-dark-border/50">
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('customerDetail.totalDebt')}</p>
            <p className="font-bold text-[22px] text-error tabular-nums mt-0.5">
              {formatMoney(customer.total_debt)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('customerDetail.paid')}</p>
            <p className="font-bold text-[22px] text-success tabular-nums mt-0.5">
              {formatMoney(customer.total_paid)}
            </p>
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <section className="grid grid-cols-3 gap-2 mb-6">
        <button
          onClick={() => navigate(`/add?customer=${id}&type=debt`)}
          className="flex flex-col items-center gap-2 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-error-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-lg">add</span>
          </div>
          <span className="text-[11px] font-medium text-text-secondary">{t('customerDetail.addDebt')}</span>
        </button>

        <button
          onClick={() => navigate(`/add?customer=${id}&type=payment`)}
          className="flex flex-col items-center gap-2 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-success-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-success text-lg">payments</span>
          </div>
          <span className="text-[11px] font-medium text-text-secondary">{t('customerDetail.payment')}</span>
        </button>

        <button
          onClick={() => handleInvite()}
          className="flex flex-col items-center gap-2 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-lg">send</span>
          </div>
          <span className="text-[11px] font-medium text-text-secondary">{t('customerDetail.reminder')}</span>
        </button>
      </section>

      {/* Transaction History */}
      <section>
        <h2 className="font-semibold text-[17px] text-text-primary dark:text-white mb-3">
          {t('customerDetail.history')}
        </h2>

        {transactions.length === 0 ? (
          <div className="bg-white dark:bg-dark-card rounded-2xl p-10 text-center shadow-card">
            <span className="material-symbols-outlined text-text-hint/40 text-3xl">receipt_long</span>
            <p className="text-[14px] text-text-hint mt-3">{t('customerDetail.noActions')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => {
              const isDebt = tx.type === 'debt';
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-2xl shadow-card"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      isDebt ? 'bg-error-bg' : 'bg-success-bg'
                    }`}>
                      <span className={`material-symbols-outlined text-lg ${isDebt ? 'text-error' : 'text-success'}`}>
                        {isDebt ? 'arrow_upward' : 'arrow_downward'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-[15px] text-text-primary dark:text-white">
                        {isDebt ? t('customerDetail.debt') : t('customerDetail.paymentLabel')}
                      </p>
                      {tx.description && (
                        <p className="text-[13px] text-text-hint mt-0.5 line-clamp-1">{tx.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-[15px] tabular-nums ${isDebt ? 'text-error' : 'text-success'}`}>
                      {isDebt ? '+' : '-'}{formatMoney(tx.amount)}
                    </p>
                    <p className="text-[11px] text-text-hint mt-0.5">{formatDate(tx.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default CustomerDetailPage;
