import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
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
import ExportPage from './pages/ExportPage';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import NavigationDrawer from './components/NavigationDrawer';
import VoiceRecordModal from './components/VoiceRecordModal';

function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface-bg dark:bg-dark-bg text-text-primary dark:text-white pb-20">
      <Header
        onMenuClick={() => setDrawerOpen(true)}
      />
      <Routes>
        <Route path="/" element={<HomePage onVoiceClick={() => setVoiceModalOpen(true)} />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />
        <Route path="/add-customer" element={<AddCustomerPage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/add" element={<AddTransactionPage />} />
        <Route path="/ai" element={<AIChatPage />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/reputation" element={<ReputationPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/export" element={<ExportPage />} />
      </Routes>
      <BottomNav />
      <NavigationDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <VoiceRecordModal open={voiceModalOpen} onClose={() => setVoiceModalOpen(false)} />
    </div>
  );
}

export default App;
