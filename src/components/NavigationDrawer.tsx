import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSubscription } from '../lib/subscription';
import { getUserName } from '../lib/telegram';
import { api } from '../lib/api';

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
  const [businessName, setBusinessName] = useState('');

  useEffect(() => {
    if (!open) return;
    api.getProfile()
      .then((p: any) => setBusinessName(p?.business_name || ''))
      .catch(() => {});
  }, [open]);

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

  const userName = getUserName();

  const menuItems = [
    { path: '/', icon: 'home', title: t('nav.home'), feature: undefined as string | undefined },
    { path: '/customers', icon: 'people', title: t('nav.customers'), feature: undefined as string | undefined },
    { path: '/scan', icon: 'document_scanner', title: t('nav.scanner'), feature: 'ai_receipt_scan' },
    { path: '/ai', icon: 'smart_toy', title: t('nav.aiAssistant'), feature: 'ai_chat' },
    { path: '/insights', icon: 'insights', title: t('nav.statistics'), feature: 'analytics' },
    { path: '/reputation', icon: 'verified', title: t('nav.reputation'), feature: undefined as string | undefined },
    { path: '/reminders', icon: 'notifications', title: t('nav.reminders'), feature: 'reminders' },
    { path: '/obligations', icon: 'account_balance_wallet', title: t('nav.obligations'), feature: undefined as string | undefined },
    { path: '/convert', icon: 'currency_exchange', title: t('nav.converter'), feature: undefined as string | undefined },
    { path: '/subscription', icon: 'workspace_premium', title: t('nav.subscription'), feature: undefined as string | undefined },
    { path: '/export', icon: 'download', title: t('nav.export'), feature: 'export' },
  ];

  const bottomItems = [
    { path: '/profile', icon: 'person', title: t('nav.profile') },
    { path: '/settings', icon: 'settings', title: t('nav.settings') },
  ];

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.menu')}
        tabIndex={-1}
        className="relative w-[280px] max-w-[80vw] bg-white h-full overflow-y-auto animate-slide-in-left shadow-[2px_0_16px_rgba(0,0,0,0.08)] outline-none flex flex-col"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-text-hint hover:bg-surface-muted hover:text-text-primary transition-colors z-10"
          aria-label="Close menu"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {/* User Info */}
        <div className="px-5 pt-12 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-surface-muted flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px] text-text-hint">person</span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-[15px] text-text-primary truncate">{userName}</p>
              {businessName && (
                <p className="text-[13px] text-text-hint truncate mt-0.5">{businessName}</p>
              )}
            </div>
          </div>
        </div>

        <div className="h-px bg-border mx-5" />

        {/* Menu Items */}
        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {menuItems.map((item) => {
            const active =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);
            const locked = item.feature ? !canUse(item.feature) : false;
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-primary text-white'
                    : 'text-text-secondary hover:bg-surface-muted'
                }`}
              >
                <span className={`material-symbols-outlined text-[20px] ${
                  active ? 'text-white' : 'text-text-hint'
                }`}>
                  {item.icon}
                </span>
                <span className="font-medium text-[14px] flex-1">{item.title}</span>
                {locked && (
                  <span className={`material-symbols-outlined text-[16px] ${
                    active ? 'text-white/50' : 'text-text-hint'
                  }`}>
                    lock
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="h-px bg-border mx-5" />

        {/* Bottom Items */}
        <div className="px-3 py-3 space-y-0.5">
          {bottomItems.map((item) => {
            const active = location.pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-primary text-white'
                    : 'text-text-secondary hover:bg-surface-muted'
                }`}
              >
                <span className={`material-symbols-outlined text-[20px] ${
                  active ? 'text-white' : 'text-text-hint'
                }`}>
                  {item.icon}
                </span>
                <span className="font-medium text-[14px]">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom safe area */}
        <div className="h-4" />
      </div>
    </div>
  );
}

export default NavigationDrawer;
