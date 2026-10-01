import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { closeTelegram } from '../lib/telegram';
import { FirstVisitHint } from './ui';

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
      case '/finances': return t('header.finances');
      case '/add-customer': return t('header.addCustomer');
      default: return 'Debter AI';
    }
  }

  // Don't show header on the scanner page (it has its own UI)
  if (location.pathname === '/scan') return null;

  // Determine hint to show for the current route (if any)
  function renderHint() {
    // Home has a specific key
    if (location.pathname === '/') return <FirstVisitHint pageKey="home" text={t('home.firstVisitHint')} />;
    if (location.pathname === '/customers') return <FirstVisitHint pageKey="customers" text={t('hints.customers')} />;
    if (location.pathname.startsWith('/customers/')) return <FirstVisitHint pageKey="customerDetail" text={t('hints.customerDetail')} />;
    if (location.pathname === '/add-customer') return <FirstVisitHint pageKey="addCustomer" text={t('hints.addCustomer')} />;
    if (location.pathname.startsWith('/add')) return <FirstVisitHint pageKey="add" text={t('hints.add')} />;
    if (location.pathname === '/ai') return <FirstVisitHint pageKey="ai" text={t('hints.ai')} />;
    if (location.pathname === '/insights') return <FirstVisitHint pageKey="insights" text={t('hints.insights')} />;
    if (location.pathname === '/obligations') return <FirstVisitHint pageKey="obligations" text={t('hints.obligations')} />;
    if (location.pathname === '/reminders') return <FirstVisitHint pageKey="reminders" text={t('hints.reminders')} />;
    if (location.pathname === '/reputation') return <FirstVisitHint pageKey="reputation" text={t('hints.reputation')} />;
    if (location.pathname === '/scan') return <FirstVisitHint pageKey="scan" text={t('hints.scan')} variant="dark" />;
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-30 grid grid-cols-[auto_1fr_auto] items-center h-14 px-4 bg-white/90 backdrop-blur-xl border-b border-border">
        <button
          onClick={onMenuClick}
          aria-label={t('nav.menu')}
          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-text-primary text-[22px] fill-1">menu</span>
        </button>

        <h1 className="font-bold text-[18px] text-text-primary tracking-tight truncate text-center">
          {getTitle()}
        </h1>

        <button
          onClick={closeTelegram}
          aria-label={t('header.close')}
          className="w-9 h-9 flex items-center justify-center rounded-full active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-text-hint text-[22px]">close</span>
        </button>
      </header>

      {/* Put the contextual first-visit hint right under the header */}
      <div className="sticky top-14 z-20">
        <div className="px-4 max-w-lg mx-auto">
          {renderHint()}
        </div>
      </div>
    </>
  );
}

export default Header;
