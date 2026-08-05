import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hapticImpact, hapticNotification } from '../lib/telegram';
import { api, ApiError } from '../lib/api';
import { formatPhoneInput } from '../lib/phone';
import { Button, Input, ErrorBanner } from '../components/ui';

interface OnboardingProps {
  onComplete: () => void;
}

function OnboardingPage({ onComplete }: OnboardingProps) {
  const { t } = useTranslation();
  const slides = [
    {
      icon: 'account_balance_wallet',
      color: 'bg-primary',
      title: t('onboarding.slide1.title'),
      description: t('onboarding.slide1.description'),
    },
    {
      icon: 'mic',
      color: 'bg-emerald-500',
      title: t('onboarding.slide2.title'),
      description: t('onboarding.slide2.description'),
    },
    {
      icon: 'document_scanner',
      color: 'bg-violet-500',
      title: t('onboarding.slide3.title'),
      description: t('onboarding.slide3.description'),
    },
    {
      icon: 'notifications_active',
      color: 'bg-amber-500',
      title: t('onboarding.slide4.title'),
      description: t('onboarding.slide4.description'),
    },
  ];

  const [current, setCurrent] = useState(0);
  const [showRegister, setShowRegister] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function next() {
    hapticImpact('light');
    if (current < slides.length - 1) {
      setCurrent(current + 1);
    } else {
      setShowRegister(true);
    }
  }

  function skip() {
    if (!showRegister) {
      setShowRegister(true);
      return;
    }
    finish();
  }

  function finish() {
    localStorage.setItem('onboarding_done', '1');
    onComplete();
  }

  async function handleRegister() {
    if (!name.trim()) {
      setError(t('onboarding.nameRequired'));
      return;
    }

    setSaving(true);
    setError('');
    try {
      await api.updateProfile({
        full_name: name.trim(),
        phone: phone.trim() || undefined,
      });
      hapticNotification('success');
      finish();
    } catch (err) {
      hapticNotification('error');
      setError(err instanceof ApiError ? err.message : t('onboarding.registerError'));
    } finally {
      setSaving(false);
    }
  }

  if (showRegister) {
    return (
      <div className="fixed inset-0 z-[100] bg-white dark:bg-dark-bg flex flex-col">
        <div className="flex justify-end p-5">
          <button
            onClick={finish}
            className="min-h-[44px] px-2 text-[14px] font-medium text-text-hint active:scale-[0.97] transition-transform"
          >
            {t('onboarding.later')}
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-center px-8 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-primary text-3xl fill-1">person</span>
          </div>

          <h1 className="text-[24px] font-bold text-text-primary dark:text-white leading-tight">
            {t('onboarding.infoTitle')}
          </h1>
          <p className="text-[14px] text-text-hint mt-2 leading-relaxed">
            {t('onboarding.infoSubtitle')}
          </p>

          <div className="mt-8 space-y-4">
            <Input
              label={`${t('onboarding.nameLabel')} *`}
              value={name}
              onChange={(e) => { setName(e.target.value); setError(''); }}
              placeholder={t('onboarding.namePlaceholder')}
              autoFocus
            />
            <Input
              label={t('onboarding.phoneLabel')}
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
              placeholder={t('onboarding.phonePlaceholder')}
              hint={t('onboarding.phoneHint')}
            />
          </div>

          {error && <ErrorBanner message={error} className="mt-4" />}
        </div>

        <div className="px-8 pb-12">
          <Button
            variant="primary"
            fullWidth
            size="lg"
            loading={saving}
            onClick={handleRegister}
          >
            {saving ? t('onboarding.saving') : t('onboarding.start')}
          </Button>
        </div>
      </div>
    );
  }

  const slide = slides[current];

  return (
    <div className="fixed inset-0 z-[100] bg-white dark:bg-dark-bg flex flex-col">
      {/* Skip */}
      <div className="flex justify-end p-5">
        <button
          onClick={skip}
          className="min-h-[44px] px-2 text-[14px] font-medium text-text-hint active:scale-[0.97] transition-transform"
        >
          {t('onboarding.skip')}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 animate-fade-in" key={current}>
        <div className={`w-28 h-28 rounded-[32px] ${slide.color} flex items-center justify-center shadow-elevated mb-8`}>
          <span className="material-symbols-outlined text-white text-5xl fill-1">{slide.icon}</span>
        </div>
        <h1 className="text-[24px] font-bold text-text-primary dark:text-white text-center leading-tight">
          {slide.title}
        </h1>
        <p className="text-[15px] text-text-hint text-center mt-3 max-w-[280px] leading-relaxed">
          {slide.description}
        </p>
      </div>

      {/* Bottom */}
      <div className="px-8 pb-12 space-y-5">
        {/* Dots */}
        <div className="flex justify-center gap-2">
          {slides.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === current ? 'w-7 bg-primary' : 'w-2 bg-text-hint/20'
              }`}
            />
          ))}
        </div>

        {/* Button */}
        <Button variant="primary" fullWidth size="lg" onClick={next}>
          {t('onboarding.continue')}
        </Button>
      </div>
    </div>
  );
}

export default OnboardingPage;
