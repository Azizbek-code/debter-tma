import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { hapticSelection } from '../lib/telegram';

const TABS = [
  { path: '/', icon: 'home', label: 'home' },
  { path: '/customers', icon: 'people', label: 'customers' },
  { path: '/scan', icon: 'document_scanner', label: 'scanner' },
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
      <div
        className="bg-white/95 backdrop-blur-sm border-t border-gray-200"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-around py-1.5 px-1 max-w-lg mx-auto">
          {TABS.map((tab) => {
            const active = isActive(tab.path);
            return (
              <button
                key={tab.path}
                onClick={() => { hapticSelection(); navigate(tab.path); }}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 min-w-[64px] rounded-lg transition-colors active:scale-95 ${
                  active
                    ? 'text-teal-600'
                    : 'text-gray-400'
                }`}
              >
                <span className={`material-symbols-outlined text-[24px] leading-none ${active ? 'font-semibold' : ''}`}>
                  {tab.icon}
                </span>
                <span className={`text-[10px] leading-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {t(`bottomNav.${tab.label}`)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
