import { Suspense, lazy, useEffect, useState, useCallback, useRef } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import NavigationDrawer from './components/NavigationDrawer';
import FeatureGate from './components/FeatureGate';
import { SubscriptionProvider, useSubscription } from './lib/subscription';
import { showBackButton, hideBackButton, hapticImpact, hapticNotification } from './lib/telegram';
import { api } from './lib/api';
import { setCurrency } from './lib/currency';
import { PageSkeleton } from './components/ui';
import { diagnoseMicDenial, getTelegramPlatform } from './lib/microphone';

const HomePage = lazy(() => import('./pages/HomePage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'));
const InsightsPage = lazy(() => import('./pages/InsightsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AddTransactionPage = lazy(() => import('./pages/AddTransactionPage'));
const AddCustomerPage = lazy(() => import('./pages/AddCustomerPage'));
const AIChatPage = lazy(() => import('./pages/AIChatPage'));
const ScanPage = lazy(() => import('./pages/ScanPage'));
const ReputationPage = lazy(() => import('./pages/ReputationPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage'));
const RemindersPage = lazy(() => import('./pages/RemindersPage'));
const ObligationsPage = lazy(() => import('./pages/ObligationsPage'));
const FinancesPage = lazy(() => import('./pages/FinancesPage'));
const ExportPage = lazy(() => import('./pages/ExportPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const ConverterPage = lazy(() => import('./pages/ConverterPage'));

const TAB_ROOTS = ['/', '/customers', '/scan', '/ai', '/settings'];

type VoiceStep = 'idle' | 'recording' | 'processing' | 'result';

function LoadingScreen() {
  return (
    <div className="min-h-dvh bg-surface-bg flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-text-secondary">Yuklanmoqda...</span>
      </div>
    </div>
  );
}

function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [voiceStep, setVoiceStep] = useState<VoiceStep>('idle');
  const [voiceResult, setVoiceResult] = useState<any>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { canUse } = useSubscription();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const handleMicToggle = useCallback(async () => {
    if (voiceStep === 'recording') {
      mediaRecorderRef.current?.stop();
      return;
    }
    if (voiceStep === 'processing') return;

    if (!canUse('ai_voice')) {
      hapticImpact('medium');
      navigate('/subscription');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setVoiceError('Brauzeringiz mikrofonni qo\'llab-quvvatlamaydi.');
      hapticNotification('error');
      return;
    }

    setVoiceResult(null);
    setVoiceError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (chunksRef.current.length === 0) { setVoiceStep('idle'); return; }

        setVoiceStep('processing');
        try {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm;codecs=opus' });
          const result = await api.sendVoice(blob);
          if (result?.extracted) {
            setVoiceResult(result);
            setVoiceStep('result');
          } else {
            setVoiceError('Hech narsa aniqlanmadi');
            setVoiceStep('idle');
          }
        } catch (err: any) {
          const msg = err?.response?.data?.error || err?.message || 'Xatolik';
          if (msg.includes('limit')) {
            setVoiceError('limit');
          } else {
            setVoiceError(msg);
          }
          setVoiceStep('idle');
        }
      };
      mr.onerror = () => { stream.getTracks().forEach((t) => t.stop()); setVoiceStep('idle'); };

      hapticImpact('heavy');
      mr.start();
      setVoiceStep('recording');
    } catch (err: any) {
      const diag = await diagnoseMicDenial();
      const platform = getTelegramPlatform();
      if (diag === 'unsupported_platform') {
        setVoiceError(`Telegram Desktop (${platform}) — mikrofon ishlamaydi. Iltimos, telefon yoki brauzerdan foydalaning.`);
      } else if (diag === 'denied') {
        setVoiceError('Mikrofn ruxsati rad etilgan. Iltimos, brauzer sozlamalaridan ruxsat bering.');
      } else {
        setVoiceError('Mikrofon xatosi');
      }
      hapticNotification('error');
    }
  }, [voiceStep, canUse, navigate]);

  const isTabRoot = TAB_ROOTS.includes(location.pathname);

  useEffect(() => {
    if (isTabRoot) {
      hideBackButton();
      return;
    }
    const goBack = () => {
      if (window.history.length > 1) navigate(-1);
      else navigate('/');
    };
    showBackButton(goBack);
    return () => hideBackButton();
  }, [isTabRoot, navigate]);

  return (
    <div className="min-h-dvh bg-surface-bg text-text-primary">
      <Header onMenuClick={() => setDrawerOpen(true)} />
      <Suspense fallback={<PageSkeleton />}>
        <div key={location.pathname} className="page-transition">
          <Routes>
            <Route path="/" element={
              <HomePage
                voiceStep={voiceStep}
                onMicToggle={handleMicToggle}
                voiceResult={voiceResult}
                voiceError={voiceError}
                onVoiceResultClear={() => { setVoiceResult(null); setVoiceError(null); setVoiceStep('idle'); }}
              />
            } />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/:id" element={<CustomerDetailPage />} />
            <Route path="/add-customer" element={<AddCustomerPage />} />
            <Route path="/insights" element={<FeatureGate feature="analytics"><InsightsPage /></FeatureGate>} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/add" element={<AddTransactionPage />} />
            <Route path="/ai" element={<FeatureGate feature="ai_chat"><AIChatPage /></FeatureGate>} />
            <Route path="/scan" element={<FeatureGate feature="ai_receipt_scan"><ScanPage /></FeatureGate>} />
            <Route path="/reputation" element={<ReputationPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            <Route path="/reminders" element={<FeatureGate feature="reminders"><RemindersPage /></FeatureGate>} />
            <Route path="/obligations" element={<ObligationsPage />} />
            <Route path="/finances" element={<FinancesPage />} />
            <Route path="/export" element={<FeatureGate feature="export"><ExportPage /></FeatureGate>} />
            <Route path="/convert" element={<ConverterPage />} />
          </Routes>
        </div>
      </Suspense>
      <BottomNav onMicClick={handleMicToggle} voiceStep={voiceStep} />
      <NavigationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}

function App() {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [checkingUser, setCheckingUser] = useState(true);

  useEffect(() => {
    if (localStorage.getItem('onboarding_done')) {
      setCheckingUser(false);
      return;
    }
    api.getProfile()
      .then((p: any) => p?.currency && setCurrency(p.currency))
      .catch(() => null);
    api.getDashboard()
      .then((data) => {
        if (data.customer_count > 0) {
          localStorage.setItem('onboarding_done', '1');
        } else {
          setShowOnboarding(true);
        }
      })
      .catch(() => {
        setShowOnboarding(true);
      })
      .finally(() => setCheckingUser(false));
  }, []);

  if (checkingUser) return <LoadingScreen />;

  if (showOnboarding) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <OnboardingPage onComplete={() => setShowOnboarding(false)} />
      </Suspense>
    );
  }

  return (
    <SubscriptionProvider>
      <AppShell />
    </SubscriptionProvider>
  );
}

export default App;
