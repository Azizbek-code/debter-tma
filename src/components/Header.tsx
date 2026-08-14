import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { closeTelegram } from '../lib/telegram';

interface HeaderProps {
  onMenuClick: () => void;
}

function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const { t } = useTranslation();

  function getTitle(): string {
    switch (location.pathname) {
      case '/': return 'Debter AI';
      case '/customers': return t('header.customers');
      case '/ai': return t('header.ai');
      case '/insights': return t('header.insights');
      case '/settings': return t('header.settings');
      case '/scan': return t('header.scan');
      case '/add': return t('header.add');
      case '/profile': return t('header.profile');
      case '/reputation': return t('header.reputation');
      case '/subscription': return t('header.subscription');
      case '/reminders': return t('header.reminders');
      case '/export': return t('header.export');
      case '/add-customer': return t('header.addCustomer');
      default: return 'Debter AI';
    }
  }

  if (location.pathname === '/scan') return null;

  return (
    <header className="sticky top-0 z-30 grid grid-cols-[auto_1fr_auto] items-center h-14 px-4 bg-surface-bg/90 dark:bg-dark-bg/90 backdrop-blur-xl border-b border-border/40 dark:border-dark-border/40">
      <button
        onClick={onMenuClick}
        aria-label={t('nav.menu')}
        className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full active:scale-[0.95] transition-transform"
      >
        <span className="material-symbols-outlined text-text-primary dark:text-white text-[22px] fill-1">menu</span>
      </button>

      <h1 className="font-bold text-[18px] text-text-primary dark:text-white tracking-tight truncate text-center">
        {getTitle()}
      </h1>

      <button
        onClick={closeTelegram}
        aria-label={t('header.close')}
        className="w-9 h-9 flex items-center justify-center rounded-full active:scale-[0.95] transition-transform"
      >
        <span className="material-symbols-outlined text-text-hint dark:text-text-hint/70 text-[22px]">close</span>
      </button>
    </header>
  );
}

export default Header;
