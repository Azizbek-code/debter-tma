import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getUserName } from '../lib/telegram';

interface HeaderProps {
  onMenuClick: () => void;
}

function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const userName = getUserName();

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
    <header className="sticky top-0 z-30 flex items-center justify-between h-14 px-5 bg-surface-bg/90 dark:bg-dark-bg/90 backdrop-blur-xl border-b border-border/40 dark:border-dark-border/40">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onMenuClick}
          aria-label={t('nav.menu')}
          className="w-8 h-8 shrink-0 rounded-full bg-primary flex items-center justify-center active:scale-[0.95] transition-transform"
        >
          <span className="text-[13px] font-semibold text-white">
            {userName.charAt(0).toUpperCase() || 'D'}
          </span>
        </button>
        <h1 className="font-bold text-[17px] text-text-primary dark:text-white tracking-tight truncate">
          {getTitle()}
        </h1>
      </div>

      <button
        onClick={() => navigate('/profile')}
        aria-label={t('header.profile')}
        className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.97] transition-all"
      >
        <span className="material-symbols-outlined text-text-primary dark:text-white text-[22px]">account_balance_wallet</span>
      </button>
    </header>
  );
}

export default Header;
