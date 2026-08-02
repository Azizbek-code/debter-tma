import { useState, useEffect } from 'react';
import { api, SubscriptionPlan, UsageInfo } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorState from '../components/ErrorState';

function SubscriptionPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [currentPlan, setCurrentPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [subscribeError, setSubscribeError] = useState('');

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadData() {
    try {
      setLoading(true);
      const [plansData, usageData] = await Promise.all([
        api.getPlans().catch(() => null),
        api.getUsage().catch(() => null),
      ]);
      if (plansData) setPlans(plansData);
      if (usageData) {
        setUsage(usageData);
        if (usageData.plan) setCurrentPlan(usageData.plan);
      }
      setError(!plansData && !usageData);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubscribe(planId: string) {
    setSubscribing(planId);
    setSubscribeError('');
    try {
      await api.subscribe(planId);
      hapticNotification('success');
      await loadData();
    } catch (e: any) {
      setSubscribeError(e?.message || "Obunani yangilashda xatolik yuz berdi");
      hapticNotification('error');
    } finally {
      setSubscribing(null);
    }
  }


  function getUsagePercent(used: number, max: number): number {
    if (max <= 0) return 0;
    return Math.min(100, Math.round((used / max) * 100));
  }

  function getUsageColor(used: number, max: number): string {
    if (max === -1) return 'bg-primary';
    const pct = (used / max) * 100;
    if (pct >= 90) return 'bg-error';
    if (pct >= 70) return 'bg-warning';
    return 'bg-success';
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {error ? (
        <ErrorState
          message="Obuna ma'lumotlarini yuklashda xatolik yuz berdi"
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : (
        <>
      <h1 className="font-bold text-xl text-text-primary dark:text-white">Obuna rejalari</h1>

      {/* Usage Stats */}
      {usage && (
        <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-4">
          <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">Joriy foydalanish</h3>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-text-hint">Mijozlar</span>
                <span className="font-medium text-text-primary dark:text-white">
                  {usage.usage.customers_count} / {usage.limits.max_customers === -1 ? '∞' : usage.limits.max_customers}
                </span>
              </div>
              <div className="h-2.5 bg-surface-card dark:bg-dark-input rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getUsageColor(usage.usage.customers_count, usage.limits.max_customers)}`}
                  style={{ width: `${usage.limits.max_customers === -1 ? 5 : getUsagePercent(usage.usage.customers_count, usage.limits.max_customers)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-text-hint">Tranzaksiyalar (oylik)</span>
                <span className="font-medium text-text-primary dark:text-white">
                  {usage.usage.transactions_count} / {usage.limits.max_transactions_monthly === -1 ? '∞' : usage.limits.max_transactions_monthly}
                </span>
              </div>
              <div className="h-2.5 bg-surface-card dark:bg-dark-input rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getUsageColor(usage.usage.transactions_count, usage.limits.max_transactions_monthly)}`}
                  style={{ width: `${usage.limits.max_transactions_monthly === -1 ? 5 : getUsagePercent(usage.usage.transactions_count, usage.limits.max_transactions_monthly)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-text-hint">AI chaqiruvlar (oylik)</span>
                <span className="font-medium text-text-primary dark:text-white">
                  {usage.usage.ai_calls_count} / {usage.limits.max_ai_calls_monthly === -1 ? '∞' : usage.limits.max_ai_calls_monthly}
                </span>
              </div>
              <div className="h-2.5 bg-surface-card dark:bg-dark-input rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getUsageColor(usage.usage.ai_calls_count, usage.limits.max_ai_calls_monthly)}`}
                  style={{ width: `${usage.limits.max_ai_calls_monthly === -1 ? 5 : getUsagePercent(usage.usage.ai_calls_count, usage.limits.max_ai_calls_monthly)}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Plans */}
      <section className="space-y-3">
        {subscribeError && (
          <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
            <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
            <span className="text-[13px] font-medium text-error-dark leading-relaxed">{subscribeError}</span>
          </div>
        )}
        {plans.map((plan) => {
          const isCurrent = plan.name === currentPlan;
          const isPro = plan.name === 'pro';

          return (
            <div
              key={plan.id}
              className={`bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card border-2 transition-all ${
                isCurrent ? 'border-primary' : isPro ? 'border-primary/30' : 'border-transparent'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-[18px] text-text-primary dark:text-white">
                    {plan.display_name}
                  </h3>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="font-bold text-[26px] text-text-primary dark:text-white font-mono">
                      {parseInt(plan.price_monthly) === 0 ? 'Bepul' : new Intl.NumberFormat('uz-UZ').format(parseInt(plan.price_monthly))}
                    </span>
                    {parseInt(plan.price_monthly) > 0 && (
                      <span className="text-[13px] text-text-hint">so'm/oy</span>
                    )}
                  </div>
                </div>
                {isCurrent && (
                  <span className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-primary text-white">
                    Joriy
                  </span>
                )}
                {isPro && !isCurrent && (
                  <span className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary">
                    Tavsiya
                  </span>
                )}
              </div>

              {/* Features */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                  <span className="material-symbols-outlined text-primary text-[16px]">people</span>
                  <span>{plan.max_customers === -1 ? 'Cheksiz' : plan.max_customers} mijoz</span>
                </div>
                <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                  <span className="material-symbols-outlined text-primary text-[16px]">receipt_long</span>
                  <span>{plan.max_transactions_monthly === -1 ? 'Cheksiz' : plan.max_transactions_monthly} tranzaksiya/oy</span>
                </div>
                <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                  <span className="material-symbols-outlined text-primary text-[16px]">smart_toy</span>
                  <span>{plan.max_ai_calls_monthly === -1 ? 'Cheksiz' : plan.max_ai_calls_monthly} AI chaqiruv/oy</span>
                </div>
                {plan.features?.map((feature, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                    <span className="material-symbols-outlined text-success text-[16px]">check_circle</span>
                    <span>{feature}</span>
                  </div>
                ))}
              </div>

              {!isCurrent && (
                <button
                  onClick={() => handleSubscribe(plan.id)}
                  disabled={subscribing === plan.id}
                  className={`w-full py-3 rounded-xl font-medium text-[14px] active:scale-[0.97] transition-all disabled:opacity-50 ${
                    isPro
                      ? 'bg-primary text-white shadow-button'
                      : 'bg-surface-card dark:bg-dark-input text-text-primary dark:text-white'
                  }`}
                >
                  {subscribing === plan.id ? 'Yuklanmoqda...' : 'Tanlash'}
                </button>
              )}
            </div>
          );
        })}
      </section>
        </>
      )}
    </div>
  );
}

export default SubscriptionPage;
