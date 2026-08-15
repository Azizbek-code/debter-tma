import { useEffect, useState } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import CustomersPage from './pages/CustomersPage';
import CustomerDetailPage from './pages/CustomerDetailPage';
import InsightsPage from './pages/InsightsPage';
import SettingsPage from './pages/SettingsPage';
import AddTransactionPage from './pages/AddTransactionPage';
import AddCustomerPage from './pages/AddCustomerPage';
import AIChatPage from './pages/AIChatPage';
import ScanPage from './pages/ScanPage';
import ReputationPage from './pages/ReputationPage';
import ProfilePage from './pages/ProfilePage';
import SubscriptionPage from './pages/SubscriptionPage';
import RemindersPage from './pages/RemindersPage';
import ObligationsPage from './pages/ObligationsPage';
import ExportPage from './pages/ExportPage';
import OnboardingPage from './pages/OnboardingPage';
import ConverterPage from './pages/ConverterPage';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import NavigationDrawer from './components/NavigationDrawer';
import FeatureGate from './components/FeatureGate';
import { SubscriptionProvider } from './lib/subscription';
import { showBackButton, hideBackButton } from './lib/telegram';
import { api } from './lib/api';
import { setCurrency } from './lib/currency';

const TAB_ROOTS = ['/', '/customers', '/scan', '/ai', '/settings'];

function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [checkingUser, setCheckingUser] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  const isTabRoot = TAB_ROOTS.includes(location.pathname);

  useEffect(() => {
    if (localStorage.getItem('onboarding_done')) {
      setCheckingUser(false);
      return;
    }
    // Load the user's currency preference for amount formatting.
    api.getProfile()
      .then((p: any) => p?.currency && setCurrency(p.currency))
      .catch(() => null);
    // Check if user is new (no customers yet)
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

  if (checkingUser) return null;

  if (showOnboarding) {
    return <OnboardingPage onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <SubscriptionProvider>
      <div className="min-h-dvh bg-surface-bg dark:bg-dark-bg text-text-primary dark:text-white pb-20">
        <Header
          onMenuClick={() => setDrawerOpen(true)}
        />
        <div key={location.pathname} className="page-transition">
          <Routes>
            <Route path="/" element={<HomePage />} />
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
            <Route path="/export" element={<FeatureGate feature="export"><ExportPage /></FeatureGate>} />
            <Route path="/convert" element={<ConverterPage />} />
          </Routes>
        </div>
        <BottomNav />
        <NavigationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </div>
    </SubscriptionProvider>
  );
}

export default App;
