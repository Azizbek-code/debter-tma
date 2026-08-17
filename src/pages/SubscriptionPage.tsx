import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, SubscriptionPlan, UsageInfo } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatMoneyWithCurrency } from '../lib/format';
import { PageSkeleton, ErrorBanner, Badge, Modal } from '../components/ui';
import { useSubscription } from '../lib/subscription';

const ADMIN_USERNAME = 'Akam_bozor';

function SubscriptionPage() {
  const { t } = useTranslation();
  const { refresh: refreshSubscription } = useSubscription();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [currentPlan, setCurrentPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [subscribeError, setSubscribeError] = useState('');
  const [showContactModal, setShowContactModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);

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
    const plan = plans.find(p => p.id === planId);
    if (plan && parseInt(plan.price_monthly) > 0) {
      setSelectedPlan(plan);
      setShowContactModal(true);
      return;
    }
    setSubscribing(planId);
    setSubscribeError('');
    try {
      await api.subscribe(planId);
      hapticNotification('success');
      await loadData();
      refreshSubscription();
    } catch (e: any) {
      setSubscribeError(e?.message || t('subscription.subscribeError'));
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

  if (loading) return <PageSkeleton />;

  const unlimited = t('subscription.unlimited');
  const isTrialActive = usage?.plan === 'trial' && usage?.trial?.active;
  const trialDaysLeft = usage?.trial?.days_left ?? 0;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {error ? (
        <ErrorBanner
          message={t('subscription.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      ) : (
        <>
          <h1 className="font-bold text-xl text-text-primary dark:text-white">{t('subscription.title')}</h1>

          {/* Trial Banner */}
          {isTrialActive && (
            <section className="bg-gradient-to-r from-primary to-primary/70 text-white rounded-2xl p-5 shadow-button animate-fade-in">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px] fill-1">rocket_launch</span>
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-[16px]">{t('subscription.trialTitle')}</h3>
                  <p className="text-[13px] text-white/85 mt-0.5 leading-relaxed">
                    {t('subscription.trialSubtitle')}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-2 bg-white/20 rounded-full px-3 py-1.5">
                    <span className="material-symbols-outlined text-[16px]">schedule</span>
                    <span className="text-[13px] font-semibold">
                      {t('subscription.trialDaysLeft', { days: trialDaysLeft })}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Usage Stats */}
          {usage && (
            <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-4">
              <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">{t('subscription.currentUsage')}</h3>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-[13px] mb-1">
                    <span className="text-text-hint">{t('subscription.customers')}</span>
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
                    <span className="text-text-hint">{t('subscription.transactions')}</span>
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
                    <span className="text-text-hint">{t('subscription.aiCalls')}</span>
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
            {subscribeError && <ErrorBanner message={subscribeError} />}
            {plans.map((plan) => {
              const isTrialOnFreePlan = isTrialActive && plan.name === 'free';
              const isCurrent = plan.name === currentPlan || isTrialOnFreePlan;
              const isPro = plan.name === 'pro';
              const price = parseInt(plan.price_monthly);
              const priceLabel = price === 0 ? t('subscription.free') : formatMoneyWithCurrency(price);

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
                          {priceLabel}
                        </span>
                        {price > 0 && (
                          <span className="text-[13px] text-text-hint">{t('subscription.perMonth')}</span>
                        )}
                      </div>
                    </div>
                    {isCurrent && (
                      <Badge tone="primary">
                        {isTrialOnFreePlan ? t('subscription.trialBadge') : t('subscription.current')}
                      </Badge>
                    )}
                    {isPro && !isCurrent && (
                      <Badge tone="primary">{t('subscription.recommended')}</Badge>
                    )}
                  </div>

                  {/* Features */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                      <span className="material-symbols-outlined text-primary text-[16px]">people</span>
                      <span>{plan.max_customers === -1 ? unlimited : t('subscription.customersCount', { count: plan.max_customers })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                      <span className="material-symbols-outlined text-primary text-[16px]">receipt_long</span>
                      <span>{plan.max_transactions_monthly === -1 ? unlimited : t('subscription.transactionsPerMonth', { count: plan.max_transactions_monthly })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[13px] text-text-secondary dark:text-gray-300">
                      <span className="material-symbols-outlined text-primary text-[16px]">smart_toy</span>
                      <span>{plan.max_ai_calls_monthly === -1 ? unlimited : t('subscription.aiCallsPerMonth', { count: plan.max_ai_calls_monthly })}</span>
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
                      className={`w-full min-h-[44px] py-3 rounded-xl font-medium text-[14px] active:scale-[0.97] transition-all disabled:opacity-50 ${
                        isPro
                          ? 'bg-primary text-white shadow-button'
                          : 'bg-surface-card dark:bg-dark-input text-text-primary dark:text-white'
                      }`}
                    >
                      {subscribing === plan.id ? t('subscription.subscribing') : t('subscription.subscribe')}
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}

      {/* Admin Contact Modal */}
      <Modal open={showContactModal} onClose={() => setShowContactModal(false)}>
        <div className="p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-primary/10 mx-auto flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-2xl">support_agent</span>
          </div>
          <h3 className="font-bold text-lg text-text-primary dark:text-white">{t('subscription.contactAdminTitle')}</h3>
          <p className="text-[14px] text-text-hint leading-relaxed">
            {t('subscription.contactAdminDesc', { plan: selectedPlan?.display_name || '' })}
          </p>
          <div className="bg-surface-muted dark:bg-dark-input rounded-xl p-4 space-y-2">
            <p className="text-[13px] text-text-hint">{t('subscription.adminTelegram')}</p>
            <a
              href={`https://t.me/${ADMIN_USERNAME}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium text-[14px] shadow-button active:scale-[0.97] transition-transform"
            >
              <span className="material-symbols-outlined text-[18px]">telegram</span>
              @{ADMIN_USERNAME}
            </a>
          </div>
          <button
            onClick={() => setShowContactModal(false)}
            className="w-full py-3 rounded-xl font-medium text-[14px] text-text-secondary bg-surface-card dark:bg-dark-input active:scale-[0.97] transition-transform"
          >
            {t('subscription.close')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default SubscriptionPage;
