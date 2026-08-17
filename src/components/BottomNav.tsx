import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { hapticSelection } from '../lib/telegram';

const TABS = [
  { path: '/', icon: 'home', label: 'home' },
  { path: '/customers', icon: 'people', label: 'customers' },
  { path: '/scan', icon: 'document_scanner', label: 'scan' },
  { path: '/settings', icon: 'settings', label: 'settings' },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const isTabRoot = ['/', '/customers', '/scan', '/settings'].includes(location.pathname);
  if (!isTabRoot) return null;

  function isActive(path: string) {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50">
      <div className="bg-white border-t border-border" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-center justify-around py-2 px-2 max-w-lg mx-auto">
          {TABS.map((tab) => (
            <button
              key={tab.path}
              onClick={() => { hapticSelection(); navigate(tab.path); }}
              className={`relative flex flex-col items-center gap-0.5 px-4 py-1.5 min-w-[60px] rounded-xl transition-all active:scale-95 ${
                isActive(tab.path)
                  ? 'text-teal-700'
                  : 'text-ink-faint'
              }`}
            >
              {isActive(tab.path) && (
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-[3px] bg-teal-700 rounded-full" />
              )}
              <span className={`material-symbols-outlined text-[22px] leading-none ${isActive(tab.path) ? 'fill-1' : ''}`}>
                {tab.icon}
              </span>
              <span className="text-[10px] font-semibold font-display">{t(`bottomNav.${tab.label}`)}</span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
