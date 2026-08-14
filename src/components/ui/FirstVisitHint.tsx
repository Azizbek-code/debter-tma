import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const SEEN_PREFIX = 'debter_hint_seen_';

export interface FirstVisitHintProps {
  pageKey: string;
  text: string;
  className?: string;
  variant?: 'light' | 'dark';
}

function FirstVisitHint({ pageKey, text, className = '', variant = 'light' }: FirstVisitHintProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(() => {
    try {
      return !localStorage.getItem(SEEN_PREFIX + pageKey);
    } catch {
      return true;
    }
  });

  if (!visible) return null;

  function dismiss() {
    try {
      localStorage.setItem(SEEN_PREFIX + pageKey, '1');
    } catch { /* ignore */ }
    setVisible(false);
  }

  const dark = variant === 'dark';

  return (
    <div
      role="status"
      className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 animate-fade-in ${
        dark
          ? 'bg-[#2d3436]/60 backdrop-blur-xl text-white'
          : 'bg-surface-muted text-text-primary dark:text-white'
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined text-lg shrink-0 ${dark ? 'text-white' : 'text-primary'}`}
        aria-hidden="true"
      >
        lightbulb
      </span>
      <p className="text-[13px] font-medium leading-snug flex-1">{text}</p>
      <button
        onClick={dismiss}
        aria-label={t('hints.gotIt')}
        className={`shrink-0 min-h-[44px] -mr-2 px-3 text-[12px] font-semibold active:scale-[0.95] transition-transform ${
          dark ? 'text-white' : 'text-text-secondary'
        }`}
      >
        {t('hints.gotIt')}
      </button>
    </div>
  );
}

export default FirstVisitHint;
