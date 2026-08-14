import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSubscription } from '../lib/subscription';

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
}

function NavigationDrawer({ open, onClose }: NavigationDrawerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { canUse } = useSubscription();
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lastFocusedRef.current = document.activeElement as HTMLElement;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);

    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      lastFocusedRef.current?.focus();
    };
  }, [open, onClose]);

  function handleNav(path: string) {
    navigate(path);
    onClose();
  }

  if (!open) return null;

  const activeClass =
    'bg-primary/10 dark:bg-primary/15 border-l-[3px] border-primary';
  const inactiveClass =
    'hover:bg-surface-card dark:hover:bg-dark-card border-l-[3px] border-transparent';

  const menuItems = [
    { path: '/', icon: 'home', title: t('nav.home'), subtitle: t('nav.homeHint') },
    { path: '/customers', icon: 'people', title: t('nav.customers'), subtitle: t('nav.customersHint') },
    { path: '/scan', icon: 'document_scanner', title: t('nav.scanner'), subtitle: t('nav.scannerHint'), feature: 'ai_receipt_scan' },
    { path: '/ai', icon: 'smart_toy', title: t('nav.aiAssistant'), subtitle: t('nav.aiAssistantHint'), feature: 'ai_chat' },
    { path: '/insights', icon: 'insights', title: t('nav.statistics'), subtitle: t('nav.statisticsHint'), feature: 'analytics' },
    { path: '/reputation', icon: 'verified', title: t('nav.reputation'), subtitle: t('nav.reputationHint') },
    { path: '/reminders', icon: 'notifications', title: t('nav.reminders'), subtitle: t('nav.remindersHint'), feature: 'reminders' },
    { path: '/obligations', icon: 'account_balance_wallet', title: t('nav.obligations'), subtitle: t('nav.obligationsHint') },
    { path: '/subscription', icon: 'workspace_premium', title: t('nav.subscription'), subtitle: t('nav.subscriptionHint') },
    { path: '/export', icon: 'download', title: t('nav.export'), subtitle: t('nav.exportHint'), feature: 'export' },
  ];

  const bottomItems = [
    { path: '/profile', icon: 'person', title: t('nav.profile'), subtitle: t('nav.profileHint') },
    { path: '/settings', icon: 'settings', title: t('nav.settings'), subtitle: t('nav.settingsHint') },
  ];

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.menu')}
        tabIndex={-1}
        className="relative w-[280px] max-w-[80vw] bg-white dark:bg-dark-bg border-r border-transparent dark:border-dark-border h-full overflow-y-auto animate-slide-in-left shadow-elevated outline-none"
      >
        {/* Header */}
        <div className="px-6 pt-12 pb-6">
          <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center mb-3">
            <span className="material-symbols-outlined text-white text-xl fill-1">account_balance_wallet</span>
          </div>
          <h2 className="font-bold text-[18px] text-text-primary dark:text-white">Debter</h2>
          <p className="text-[12px] text-text-hint mt-0.5">{t('nav.drawerSubtitle')}</p>
        </div>

        {/* Menu Items */}
        <div className="px-3 space-y-0.5">
          {menuItems.map((item) => {
            const active = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
            const locked = item.feature ? !canUse(item.feature) : false;
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl active:scale-[0.98] transition-all text-left ${
                  active ? activeClass : inactiveClass
                }`}
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  active ? 'bg-primary/20 text-primary' : 'bg-surface-card dark:bg-dark-input text-text-hint'
                }`}>
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                </div>
                <div className="flex-1">
                  <p className={`font-medium text-[15px] ${active ? 'text-primary' : 'text-text-primary dark:text-white'}`}>{item.title}</p>
                  <p className="text-[11px] text-text-hint">{item.subtitle}</p>
                </div>
                {locked && (
                  <span className="material-symbols-outlined text-[18px] text-text-hint fill-1">lock</span>
                )}
              </button>
            );
          })}

          <div className="border-t border-border dark:border-dark-border my-3 mx-2" />

          {bottomItems.map((item) => {
            const active = location.pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl active:scale-[0.98] transition-all text-left ${
                  active ? activeClass : inactiveClass
                }`}
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  active ? 'bg-primary/20 text-primary' : 'bg-surface-card dark:bg-dark-input text-text-hint'
                }`}>
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                </div>
                <div>
                  <p className={`font-medium text-[15px] ${active ? 'text-primary' : 'text-text-primary dark:text-white'}`}>{item.title}</p>
                  <p className="text-[11px] text-text-hint">{item.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-5 border-t border-border/50 dark:border-dark-border/50" />
      </div>
    </div>
  );
}

export default NavigationDrawer;
