import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
}

function NavigationDrawer({ open, onClose }: NavigationDrawerProps) {
  const navigate = useNavigate();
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
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menyu"
        tabIndex={-1}
        className="relative w-[280px] max-w-[80vw] bg-white dark:bg-dark-bg h-full overflow-y-auto animate-slide-in-left shadow-elevated outline-none"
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
          <button onClick={() => handleNav('/')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">home</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('nav.home')}</p>
              <p className="text-[12px] text-text-hint">{t('nav.homeHint')}</p>
            </div>
          </button>

          <button onClick={() => handleNav('/customers')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">people</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('nav.customers')}</p>
              <p className="text-[12px] text-text-hint">{t('nav.customersHint')}</p>
            </div>
          </button>

          <button onClick={() => handleNav('/scan')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">document_scanner</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('nav.scanner')}</p>
              <p className="text-[12px] text-text-hint">{t('nav.scannerHint')}</p>
            </div>
          </button>

          <button onClick={() => handleNav('/ai')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">smart_toy</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">AI Yordamchi</p>
              <p className="text-[12px] text-text-hint">Sun'iy intellekt bilan suhbat</p>
            </div>
          </button>

          <button onClick={() => handleNav('/insights')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">insights</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Statistika</p>
              <p className="text-[12px] text-text-hint">Tahlil va hisobotlar</p>
            </div>
          </button>

          <button onClick={() => handleNav('/reputation')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">verified</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Reputatsiya</p>
              <p className="text-[12px] text-text-hint">Ishonch darajangiz</p>
            </div>
          </button>

          <button onClick={() => handleNav('/reminders')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">notifications</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Eslatmalar</p>
              <p className="text-[12px] text-text-hint">Qarzdorlarga eslatma</p>
            </div>
          </button>

          <button onClick={() => handleNav('/subscription')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">workspace_premium</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Obuna</p>
              <p className="text-[12px] text-text-hint">Reja va limitlar</p>
            </div>
          </button>

          <button onClick={() => handleNav('/export')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">download</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Eksport</p>
              <p className="text-[12px] text-text-hint">Ma'lumotlarni yuklab olish</p>
            </div>
          </button>

          <div className="border-t border-border dark:border-dark-border my-2 mx-2" />

          <button onClick={() => handleNav('/profile')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">person</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Profil</p>
              <p className="text-[12px] text-text-hint">Shaxsiy ma'lumotlar</p>
            </div>
          </button>

          <button onClick={() => handleNav('/settings')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-surface-card dark:hover:bg-dark-card active:scale-[0.98] transition-all text-left">
            <span className="material-symbols-outlined text-text-hint text-[22px]">settings</span>
            <div>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">Sozlamalar</p>
              <p className="text-[12px] text-text-hint">Xavfsizlik va sinxronizatsiya</p>
            </div>
          </button>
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
