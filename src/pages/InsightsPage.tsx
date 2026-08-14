import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, InsightData, InsightsResponse, CustomerInsight } from '../lib/api';
import { formatMoney } from '../lib/format';
import { PageSkeleton, ErrorBanner, EmptyState, FirstVisitHint } from '../components/ui';

function InsightsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<InsightData | null>(null);
  const [riskData, setRiskData] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState<'overview' | 'risk'>('overview');

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadData() {
    try {
      setLoading(true);
      const [insights, customerInsights] = await Promise.all([
        api.getInsights().catch(() => null),
        api.getCustomerInsights().catch(() => null),
      ]);
      if (insights) setData(insights);
      if (customerInsights) setRiskData(customerInsights);
      setError(!insights && !customerInsights);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function getRiskColor(level: string) {
    switch (level) {
      case 'critical': return 'bg-red-500';
      case 'high': return 'bg-orange-400';
      case 'medium': return 'bg-amber-400';
      case 'low': return 'bg-emerald-500';
      default: return 'bg-gray-300';
    }
  }

  function getRiskBadge(level: string) {
    switch (level) {
      case 'critical': return { bg: 'bg-red-50 dark:bg-red-900/20', text: 'text-red-600 dark:text-red-400', label: t('insights.critical') };
      case 'high': return { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-600 dark:text-orange-400', label: t('insights.high') };
      case 'medium': return { bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-600 dark:text-amber-400', label: t('insights.medium') };
      case 'low': return { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600 dark:text-emerald-400', label: t('insights.low') };
      default: return { bg: 'bg-gray-50', text: 'text-gray-600', label: t('insights.unknown') };
    }
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {/* First-visit hint */}
      <FirstVisitHint pageKey="insights" text={t('hints.insights')} />

      {/* Tab Switcher */}
      <div className="flex border-b border-border/50 dark:border-dark-border/50">
        <button
          onClick={() => setActiveTab('overview')}
          className={`relative flex-1 py-3 text-[14px] font-medium transition-all ${
            activeTab === 'overview' ? 'text-primary' : 'text-text-hint'
          }`}
        >
          {t('insights.overviewTab')}
          {activeTab === 'overview' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('risk')}
          className={`relative flex-1 py-3 text-[14px] font-medium transition-all ${
            activeTab === 'risk' ? 'text-primary' : 'text-text-hint'
          }`}
        >
          {t('insights.riskTab')}
          {activeTab === 'risk' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-full" />
          )}
        </button>
      </div>

      {error ? (
        <ErrorBanner
          message={t('insights.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      ) : (
        <>
          {activeTab === 'overview' && (
        <>
          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white dark:bg-dark-card rounded-2xl p-4 min-[400px]:p-5 shadow-card border border-border/30 dark:border-dark-border/30 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
                <span className="material-symbols-outlined text-primary text-xl">monitoring</span>
              </div>
              <p className="text-[11px] text-text-hint uppercase tracking-wider font-medium">{t('insights.totalDebt')}</p>
              <p className="font-bold text-[20px] min-[400px]:text-[24px] text-text-primary dark:text-white tabular-nums mt-1 break-words">
                {riskData ? formatMoney(riskData.total_outstanding) : '0'}
              </p>
              <p className="text-[10px] text-text-hint mt-0.5">{t('insights.uzsBalance')}</p>
            </div>

            <div className="bg-white dark:bg-dark-card rounded-2xl p-4 min-[400px]:p-5 shadow-card border border-border/30 dark:border-dark-border/30 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-error/10 flex items-center justify-center mb-3">
                <span className="material-symbols-outlined text-error text-xl">warning</span>
              </div>
              <p className="text-[11px] text-text-hint uppercase tracking-wider font-medium">{t('insights.risky')}</p>
              <p className="font-bold text-[20px] min-[400px]:text-[24px] text-error tabular-nums mt-1 break-words">
                {riskData ? riskData.summary.critical + riskData.summary.high : 0}
              </p>
              <p className="text-[12px] text-text-hint mt-0.5">{t('insights.riskyCustomers')}</p>
            </div>
          </div>

          {/* Risk Distribution Bar */}
          {riskData && (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card border border-border/30 dark:border-dark-border/30">
              <div className="flex items-center gap-2 mb-4">
                <span className="material-symbols-outlined text-primary text-lg">donut_small</span>
                <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">
                  {t('insights.riskDistribution')}
                </h3>
              </div>
              <div className="flex rounded-full overflow-hidden h-3 mb-5 bg-surface-card dark:bg-dark-input">
                {riskData.customers.length > 0 && riskData.summary.critical > 0 && (
                  <div className="bg-red-500 transition-all duration-700" style={{ width: `${(riskData.summary.critical / riskData.customers.length) * 100}%` }} />
                )}
                {riskData.customers.length > 0 && riskData.summary.high > 0 && (
                  <div className="bg-orange-400 transition-all duration-700" style={{ width: `${(riskData.summary.high / riskData.customers.length) * 100}%` }} />
                )}
                {riskData.customers.length > 0 && riskData.summary.medium > 0 && (
                  <div className="bg-amber-400 transition-all duration-700" style={{ width: `${(riskData.summary.medium / riskData.customers.length) * 100}%` }} />
                )}
                {riskData.customers.length > 0 && riskData.summary.low > 0 && (
                  <div className="bg-emerald-500 transition-all duration-700" style={{ width: `${(riskData.summary.low / riskData.customers.length) * 100}%` }} />
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-red-50/50 dark:bg-red-900/10">
                  <p className="text-[15px] font-bold text-red-500 tabular-nums">{riskData.summary.critical}</p>
                  <p className="text-[10px] text-text-hint font-medium">{t('insights.critical')}</p>
                </div>
                <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-orange-50/50 dark:bg-orange-900/10">
                  <p className="text-[15px] font-bold text-orange-500 tabular-nums">{riskData.summary.high}</p>
                  <p className="text-[10px] text-text-hint font-medium">{t('insights.high')}</p>
                </div>
                <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-amber-50/50 dark:bg-amber-900/10">
                  <p className="text-[15px] font-bold text-amber-500 tabular-nums">{riskData.summary.medium}</p>
                  <p className="text-[10px] text-text-hint font-medium">{t('insights.medium')}</p>
                </div>
                <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-900/10">
                  <p className="text-[15px] font-bold text-emerald-500 tabular-nums">{riskData.summary.low}</p>
                  <p className="text-[10px] text-text-hint font-medium">{t('insights.low')}</p>
                </div>
              </div>
            </div>
          )}

          {/* AI Insights */}
          {data?.insights && data.insights.length > 0 && (
            <section className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-3 shadow-card">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary fill-1 text-lg">lightbulb</span>
                <h2 className="font-semibold text-[16px] text-text-primary dark:text-white">{t('insights.aiInsights')}</h2>
              </div>
              {data.insights.map((insight, index) => (
                <div key={index} className="flex gap-3 items-start">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                  <p className="text-[14px] text-text-secondary dark:text-white/70 leading-relaxed">{insight}</p>
                </div>
              ))}
            </section>
          )}

          {/* Recommendations */}
          {data?.recommendations && data.recommendations.length > 0 && (
            <section className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-3 shadow-card">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">task_alt</span>
                <h2 className="font-semibold text-[16px] text-text-primary dark:text-white">{t('insights.recommendations')}</h2>
              </div>
              {data.recommendations.map((rec, index) => (
                <div key={index} className="flex gap-3 items-start">
                  <div className="w-1.5 h-1.5 rounded-full bg-success mt-2 shrink-0" />
                  <p className="text-[14px] text-text-secondary dark:text-white/70 leading-relaxed">{rec}</p>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {activeTab === 'risk' && riskData && (
        <>
          {/* Customer Risk Cards */}
          <div className="space-y-3">
            {riskData.customers.map((customer: CustomerInsight) => {
              const badge = getRiskBadge(customer.risk_level);
              return (
                <div key={customer.customer_id} className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-3 shadow-card">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${badge.bg}`}>
                        <span className={`text-[15px] font-semibold ${badge.text}`}>{customer.customer_name.charAt(0)}</span>
                      </div>
                      <div>
                        <p className="font-medium text-[15px] text-text-primary dark:text-white">{customer.customer_name}</p>
                        {customer.phone && <p className="text-[12px] text-text-hint">{customer.phone}</p>}
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${badge.bg} ${badge.text}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Repayment Probability Bar */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-[12px] text-text-hint">{t('insights.repaymentProbability')}</span>
                      <span className="text-[13px] font-semibold tabular-nums text-text-primary dark:text-white">
                        {customer.repayment_probability}%
                      </span>
                    </div>
                    <div className="w-full bg-surface-card dark:bg-dark-input rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${getRiskColor(customer.risk_level)}`}
                        style={{ width: `${customer.repayment_probability}%` }}
                      />
                    </div>
                  </div>

                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 dark:border-dark-border/50">
                    <div>
                      <p className="text-[10px] text-text-hint uppercase">{t('insights.debtLabel')}</p>
                      <p className="font-semibold text-[13px] text-error tabular-nums">{formatMoney(customer.balance)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-hint uppercase">{t('insights.paidLabel')}</p>
                      <p className="font-semibold text-[13px] text-success tabular-nums">{formatMoney(customer.total_paid)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-hint uppercase">{t('insights.lastPayment')}</p>
                      <p className="font-semibold text-[13px] text-text-primary dark:text-white tabular-nums">
                        {customer.days_since_last_payment !== null
                          ? t('insights.days', { days: customer.days_since_last_payment })
                          : t('insights.never')}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {riskData.customers.length === 0 && (
            <EmptyState icon="analytics" title={t('insights.noData')} />
          )}
          </>
        )}
        </>
      )}
    </div>
  );
}

export default InsightsPage;
