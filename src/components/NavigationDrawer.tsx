import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
}

function NavigationDrawer({ open, onClose }: NavigationDrawerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);

    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  function handleNav(path: string) {
    navigate(path);
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menyu"
        tabIndex={-1}
        className="relative w-[280px] max-w-[80vw] bg-white dark:bg-dark-bg border-r border-transparent dark:border-dark-border h-full overflow-y-auto animate-slide-in-left shadow-elevated outline-none"
      >
        {/* Header */}
        <div className="px-6 pt-12 pb-6">
          <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-white text-xl fill-1">account_balance_wallet</span>
          </div>
          <h2 className="font-bold text-xl text-text-primary dark:text-white">Debter</h2>
          <p className="text-[13px] text-text-hint mt-1">{t('nav.drawerSubtitle')}</p>
        </div>

        {/* Menu Items */}
        <div className="px-3 space-y-0.5">
          {[
            { path: '/', icon: 'home', title: t('nav.home'), subtitle: t('nav.homeHint') },
            { path: '/customers', icon: 'people', title: t('nav.customers'), subtitle: t('nav.customersHint') },
            { path: '/scan', icon: 'document_scanner', title: t('nav.scanner'), subtitle: t('nav.scannerHint') },
            { path: '/ai', icon: 'smart_toy', title: 'AI Yordamchi', subtitle: "Sun'iy intellekt bilan suhbat" },
            { path: '/insights', icon: 'insights', title: 'Statistika', subtitle: 'Tahlil va hisobotlar' },
            { path: '/reputation', icon: 'verified', title: 'Reputatsiya', subtitle: 'Ishonch darajangiz' },
            { path: '/reminders', icon: 'notifications', title: 'Eslatmalar', subtitle: 'Qarzdorlarga eslatma' },
            { path: '/subscription', icon: 'workspace_premium', title: 'Obuna', subtitle: 'Reja va limitlar' },
            { path: '/export', icon: 'download', title: 'Eksport', subtitle: "Ma'lumotlarni yuklab olish" },
          ].map((item) => {
            const active = item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl active:scale-[0.98] transition-all text-left ${
                  active
                    ? 'bg-primary-50 dark:bg-primary-50 border-l-[3px] border-primary'
                    : 'hover:bg-surface-card dark:hover:bg-dark-card border-l-[3px] border-transparent'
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

          <div className="border-t border-border dark:border-dark-border my-3 mx-2" />

          {[
            { path: '/profile', icon: 'person', title: 'Profil', subtitle: "Shaxsiy ma'lumotlar" },
            { path: '/settings', icon: 'settings', title: 'Sozlamalar', subtitle: 'Xavfsizlik va sinxronizatsiya' },
          ].map((item) => {
            const active = location.pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl active:scale-[0.98] transition-all text-left ${
                  active
                    ? 'bg-primary-50 dark:bg-primary-50 border-l-[3px] border-primary'
                    : 'hover:bg-surface-card dark:hover:bg-dark-card border-l-[3px] border-transparent'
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
        <div className="absolute bottom-0 left-0 right-0 p-5 border-t border-border/50 dark:border-dark-border/50">
          <p className="text-center text-[12px] text-text-hint">Debter v2.1.0</p>
        </div>
      </div>
    </div>
  );
}

export default NavigationDrawer;
