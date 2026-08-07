import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSubscription } from '../lib/subscription';
import { PageSkeleton } from './ui';
import { hapticImpact } from '../lib/telegram';

interface LockScreenProps {
  onUpgrade: () => void;
}

export function LockScreen({ onUpgrade }: LockScreenProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center px-8 py-16 text-center animate-fade-in">
      <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-5">
        <span className="material-symbols-outlined text-primary text-[40px] fill-1">lock</span>
      </div>
      <h2 className="text-xl font-bold text-text-primary dark:text-white mb-2">
        {t('lock.title')}
      </h2>
      <p className="text-[14px] text-text-hint leading-relaxed mb-6 max-w-[300px]">
        {t('lock.description')}
      </p>
      <button
        onClick={onUpgrade}
        className="bg-primary text-white text-[15px] font-semibold px-6 py-3 rounded-2xl shadow-button active:scale-[0.97] transition-all"
      >
        {t('lock.upgradeButton')}
      </button>
      <p className="text-[12px] text-text-hint mt-3">{t('lock.trialHint')}</p>
    </div>
  );
}

interface FeatureGateProps {
  feature: string;
  children: ReactNode;
}

export function FeatureGate({ feature, children }: FeatureGateProps) {
  const navigate = useNavigate();
  const { loading, canUse } = useSubscription();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!canUse(feature)) {
    return (
      <LockScreen
        onUpgrade={() => {
          hapticImpact('medium');
          navigate('/subscription');
        }}
      />
    );
  }

  return <>{children}</>;
}

export default FeatureGate;
