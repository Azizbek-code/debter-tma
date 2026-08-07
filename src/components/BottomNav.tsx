import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { hapticSelection } from '../lib/telegram';
import { useSubscription } from '../lib/subscription';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  feature?: string;
}

function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { canUse } = useSubscription();

  const navItems: NavItem[] = [
    { path: '/', label: t('bottomNav.home'), icon: 'home' },
    { path: '/scan', label: t('bottomNav.scanner'), icon: 'document_scanner', feature: 'ai_receipt_scan' },
    { path: '/customers', label: t('bottomNav.customers'), icon: 'people' },
    { path: '/ai', label: t('bottomNav.aiChat'), icon: 'smart_toy', feature: 'ai_chat' },
    { path: '/insights', label: t('bottomNav.statistics'), icon: 'insights', feature: 'analytics' },
  ];

  function handleNav(path: string) {
    hapticSelection();
    navigate(path);
  }

  function isActive(path: string): boolean {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  }

  if (location.pathname === '/scan') return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-dark-bg/95 backdrop-blur-xl border-t border-border/30 dark:border-dark-border/30 z-40">
      <div className="flex items-center justify-around py-2 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const locked = item.feature ? !canUse(item.feature) : false;
          return (
            <button
              key={item.path}
              onClick={() => handleNav(item.path)}
              aria-current={isActive(item.path) ? 'page' : undefined}
              aria-label={item.label}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1.5 min-h-[44px] rounded-xl transition-all active:scale-[0.97] ${
                isActive(item.path)
                  ? 'text-primary'
                  : 'text-text-hint dark:text-text-hint/70'
              }`}
            >
              {isActive(item.path) && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-[3px] bg-primary rounded-full" />
              )}
              <span className={`material-symbols-outlined text-[22px] ${isActive(item.path) ? 'fill-1' : ''}`}>
                {item.icon}
              </span>
              {locked && (
                <span className="absolute top-0 right-0 translate-x-1 -translate-y-0.5 w-4 h-4 rounded-full bg-primary/15 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[11px] text-primary fill-1">lock</span>
                </span>
              )}
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default BottomNav;
