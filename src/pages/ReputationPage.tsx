import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ReputationScore } from '../lib/api';
import { formatDate } from '../lib/format';
import { PageSkeleton, ErrorBanner, FirstVisitHint } from '../components/ui';

export default function ReputationPage() {
  const { t } = useTranslation();
  const [consent, setConsent] = useState<boolean | null>(null);
  const [score, setScore] = useState<ReputationScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadData() {
    try {
      setLoading(true);
      setError(false);
      const [consentRes, scoreRes] = await Promise.all([
        api.getMyConsent(),
        api.getMyReputation(),
      ]);
      setConsent(consentRes.consent_given);
      setScore(scoreRes);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  async function toggleConsent() {
    if (consent === null) return;
    setToggling(true);
    setToggleError('');
    try {
      const res = await api.setConsent(!consent);
      setConsent(res.consent_given);
      const scoreRes = await api.getMyReputation();
      setScore(scoreRes);
    } catch (e: any) {
      setToggleError(e?.message || t('reputation.toggleError'));
    } finally {
      setToggling(false);
    }
  }

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      <FirstVisitHint pageKey="reputation" text={t('hints.reputation')} />

      {error ? (
        <ErrorBanner
          message={t('reputation.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('common.retry')}
        />
      ) : (
        <>
      <div>
        <h1 className="font-bold text-xl text-text-primary dark:text-white">{t('reputation.title')}</h1>
        <p className="text-[14px] text-text-hint mt-1">
          {t('reputation.subtitle')}
        </p>
      </div>

      {toggleError && (
        <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
          <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
          <span className="text-[13px] font-medium text-error-dark leading-relaxed">{toggleError}</span>
        </div>
      )}

      {/* Consent Toggle */}
      <div className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex-1 pr-4">
            <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('reputation.programTitle')}</p>
            <p className="text-[13px] text-text-hint mt-1">
              {t('reputation.programDescription')}
            </p>
          </div>
          <button
            onClick={toggleConsent}
            disabled={toggling}
            className={`relative w-12 h-7 rounded-full transition-colors ${
              consent ? 'bg-primary' : 'bg-surface-muted dark:bg-dark-input'
            } ${toggling ? 'opacity-50' : ''}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-transform ${
                consent ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Score Display */}
      {consent && score && (
        <div className="space-y-4">
          {score.available ? (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-6 shadow-card text-center">
              <div className="relative w-28 h-28 mx-auto mb-4">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="7" className="text-surface-card dark:text-dark-input" />
                  <circle
                    cx="50" cy="50" r="42" fill="none"
                    stroke={score.score! >= 70 ? '#10B981' : score.score! >= 40 ? '#F59E0B' : '#EF4444'}
                    strokeWidth="7"
                    strokeDasharray={`${(score.score! / 100) * 264} 264`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[28px] font-bold text-text-primary dark:text-white tabular-nums">{Math.round(score.score!)}</span>
                </div>
              </div>
              <p className="text-[15px] font-medium text-text-primary dark:text-white">
                {score.score! >= 70 ? t('reputation.highTrust') : score.score! >= 40 ? t('reputation.mediumTrust') : t('reputation.lowTrust')}
              </p>
              <p className="text-[13px] text-text-hint mt-2">
                {t('reputation.shopHistory', { count: score.shops_count })}
              </p>
              {score.calculated_at && (
                <p className="text-[12px] text-text-hint mt-1">
                  {t('reputation.lastUpdated', { date: formatDate(score.calculated_at) })}
                </p>
              )}
            </div>
          ) : (
            <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-8 text-center">
              <div className="w-14 h-14 bg-surface-muted dark:bg-dark-input rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="material-symbols-outlined text-text-hint text-2xl">help</span>
              </div>
              <p className="text-[15px] font-medium text-text-primary dark:text-white">
                {score.reason === 'insufficient_history'
                  ? t('reputation.insufficientData')
                  : t('reputation.notCalculated')}
              </p>
              <p className="text-[13px] text-text-hint mt-1">
                {score.reason === 'insufficient_history'
                  ? t('reputation.insufficientDataHint')
                  : t('reputation.notCalculatedHint')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Info when consent is off */}
      {!consent && (
        <div className="bg-primary/10 dark:bg-primary/15 rounded-2xl p-5">
          <p className="text-[14px] text-primary font-medium">{t('reputation.disabled')}</p>
          <p className="text-[13px] text-primary/70 mt-1">
            {t('reputation.disabledHint')}
          </p>
        </div>
      )}
        </>
      )}
    </div>
  );
}
