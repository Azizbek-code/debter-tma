import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { hapticSelection } from '../lib/telegram';

const TABS = [
  { path: '/', icon: 'home', label: 'home' },
  { path: '/customers', icon: 'people', label: 'customers' },
  { path: '/insights', icon: 'bar_chart', label: 'reports' },
  { path: '/settings', icon: 'settings', label: 'settings' },
];

type VoiceStep = 'idle' | 'recording' | 'processing' | 'result';

interface BottomNavProps {
  onMicClick?: () => void;
  voiceStep?: VoiceStep;
}

export default function BottomNav({ onMicClick, voiceStep = 'idle' }: BottomNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const isTabRoot = ['/', '/customers', '/insights', '/settings'].includes(location.pathname);
  if (!isTabRoot) return null;

  const isRecording = voiceStep === 'recording';
  const isProcessing = voiceStep === 'processing';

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
        <div className="relative flex items-end justify-around py-1.5 px-1 max-w-lg mx-auto">
          {TABS.slice(0, 2).map((tab) => {
            const active = isActive(tab.path);
            return (
              <button
                key={tab.path}
                onClick={() => { hapticSelection(); navigate(tab.path); }}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 min-w-[64px] rounded-lg transition-colors active:scale-95 ${
                  active ? 'text-primary' : 'text-gray-400'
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

          {/* Center Mic FAB — the ONE mic button */}
          <div className="relative flex items-center justify-center">
            {/* Waveform bars — visible during recording */}
            {isRecording && (
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 flex items-end gap-[3px] h-5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className="w-[3px] rounded-full bg-primary"
                    style={{
                      animation: `waveform-bar 0.8s ease-in-out ${i * 0.1}s infinite alternate`,
                      height: '100%',
                    }}
                  />
                ))}
              </div>
            )}

            <button
              onClick={onMicClick}
              disabled={isProcessing}
              title={isRecording ? t('bottomNav.stopRecording', 'To\'xtatish') : t('bottomNav.audio')}
              className={`flex items-center justify-center rounded-full w-14 h-14 -mt-5 shadow-fab active:scale-95 transition-all duration-200 ${
                isRecording
                  ? 'bg-owed text-white scale-110'
                  : isProcessing
                    ? 'bg-primary/60 text-white'
                    : 'bg-primary text-white'
              }`}
            >
              {isProcessing ? (
                <span className="material-symbols-outlined text-[28px] animate-spin">sync</span>
              ) : isRecording ? (
                <span className="material-symbols-outlined text-[28px]">stop</span>
              ) : (
                <span className="material-symbols-outlined text-[28px]">mic</span>
              )}
            </button>

            {/* Pulse ring — visible during recording */}
            {isRecording && (
              <span className="absolute inset-0 rounded-full border-2 border-owed/40 animate-pulse-ring pointer-events-none" />
            )}
          </div>

          {TABS.slice(2).map((tab) => {
            const active = isActive(tab.path);
            return (
              <button
                key={tab.path}
                onClick={() => { hapticSelection(); navigate(tab.path); }}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 min-w-[64px] rounded-lg transition-colors active:scale-95 ${
                  active ? 'text-primary' : 'text-gray-400'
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
