import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getUserName, hapticNotification } from '../lib/telegram';
import { api, DashboardData } from '../lib/api';
import { formatPhoneInput, formatPhoneDisplay } from '../lib/phone';
import { formatMoney as formatMoneyLocale, formatDate as formatDateLocale } from '../lib/format';
import { setCurrency } from '../lib/currency';
import { PageSkeleton, Button, Input, ErrorBanner, Badge, useToast } from '../components/ui';

interface ProfileInfo {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  business_name?: string;
  role: string;
  language: string;
  currency?: string;
  telegram_id?: string;
  created_at: string;
}

function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileInfo | null>(null);
  const [stats, setStats] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [editForm, setEditForm] = useState({ full_name: '', phone: '', business_name: '' });

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const [profileData, dashData] = await Promise.all([
        api.getProfile().catch(() => null),
        api.getDashboard().catch(() => null),
      ]);
      if (profileData) {
        setProfile(profileData);
        setCurrency(profileData.currency || 'UZS');
        setEditForm({
          full_name: profileData.full_name || '',
          phone: formatPhoneDisplay(profileData.phone || ''),
          business_name: profileData.business_name || '',
        });
      }
      if (dashData) setStats(dashData);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSaveError('');
    try {
      await api.updateProfile(editForm);
      setProfile(prev => prev ? { ...prev, ...editForm } : null);
      setEditing(false);
      hapticNotification('success');
      toast(t('toast.saved'), 'success');
    } catch (e: any) {
      setSaveError(e?.message || t('profile.saveError'));
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageSkeleton />;

  const displayName = profile?.full_name || getUserName();

  return (
    <div style={{ background: '#EDEAE0' }} className="min-h-screen">
      <div className="px-5 pt-4 space-y-5 max-w-lg mx-auto pb-28">
        {/* Profile Header */}
        <section className="bg-white rounded-2xl p-6 shadow-card">
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center shrink-0 font-display font-bold text-[22px]"
              style={{ background: '#E7F1F0', color: '#14505E' }}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-[20px] text-ink truncate">{displayName}</h1>
              <p className="text-[14px] text-ink-faint mt-0.5 truncate">
                {profile?.business_name || 'app-store'}
              </p>
              <p className="text-[14px] text-ink-faint mt-0.5 truncate">
                {profile?.role === 'shop_owner' ? t('profile.roleShopOwner') : t('profile.roleUser')}
              </p>
            </div>
            <button
              onClick={() => setEditing(!editing)}
              aria-label={t('profile.edit')}
              aria-expanded={editing}
              className="w-11 h-11 rounded-full flex items-center justify-center active:scale-[0.97] transition-transform"
              style={{ background: '#F7F6F1' }}
            >
              <span className="material-symbols-outlined text-teal-700 text-xl">
                {editing ? 'close' : 'edit'}
              </span>
            </button>
          </div>

          {/* Stats */}
          {stats && (
            <div className="grid grid-cols-3 gap-2 min-[400px]:gap-3 mt-5 pt-5" style={{ borderTop: '1px solid #E4E1D6' }}>
              <div className="min-w-0">
                <p className="font-display font-bold text-[15px] min-[400px]:text-[18px] text-owed tabular-nums break-words">{formatMoneyLocale(stats.total_debt)}</p>
                <p className="text-[10px] text-ink-faint uppercase mt-0.5">{t('profile.totalDebt')}</p>
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-[15px] min-[400px]:text-[18px] text-paid tabular-nums break-words">{formatMoneyLocale(stats.total_paid)}</p>
                <p className="text-[10px] text-ink-faint uppercase mt-0.5">{t('profile.totalPaid')}</p>
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-[15px] min-[400px]:text-[18px] text-ink tabular-nums break-words">{stats.customer_count}</p>
                <p className="text-[10px] text-ink-faint uppercase mt-0.5">{t('profile.customers')}</p>
              </div>
            </div>
          )}
        </section>

        {/* Edit Form */}
        {editing && (
          <section className="bg-white rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
            <h3 className="font-semibold text-[16px] text-ink">{t('profile.editTitle')}</h3>

            <Input
              label={t('profile.nameLabel')}
              value={editForm.full_name}
              onChange={(e) => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
            />

            <Input
              label={t('profile.phoneLabel')}
              type="tel"
              inputMode="tel"
              value={editForm.phone}
              onChange={(e) => setEditForm(prev => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
              placeholder="+998 90 123 45 67"
            />

            <Input
              label={t('profile.businessNameLabel')}
              value={editForm.business_name}
              onChange={(e) => setEditForm(prev => ({ ...prev, business_name: e.target.value }))}
              placeholder={t('profile.businessNamePlaceholder')}
            />

            {saveError && <ErrorBanner message={saveError} />}

            <Button variant="primary" fullWidth loading={saving} onClick={handleSave}>
              {saving ? t('profile.saving') : t('profile.save')}
            </Button>
          </section>
        )}

        {/* Info Cards */}
        <section className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('profile.accountInfo')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden">
            {profile?.phone && (
              <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-teal-700 text-xl">phone</span>
                  <p className="text-[15px] text-ink">{profile.phone}</p>
                </div>
              </div>
            )}
            {profile?.email && !profile.email.startsWith('tg_') && (
              <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-teal-700 text-xl">email</span>
                  <p className="text-[15px] text-ink">{profile.email}</p>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">telegram</span>
                <p className="text-[15px] text-ink">{t('profile.connectedTelegram')}</p>
              </div>
              <Badge tone="success">{t('profile.active')}</Badge>
            </div>
            {profile?.created_at && (
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-teal-700 text-xl">calendar_today</span>
                  <div>
                    <p className="text-[15px] text-ink">{t('profile.registered')}</p>
                    <p className="text-[12px] text-ink-faint">{formatDateLocale(profile.created_at)}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Quick Links */}
        <section className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('profile.quickLinks')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden">
            <button
              onClick={() => navigate('/settings')}
              className="w-full flex items-center justify-between p-4 min-h-[56px] transition-colors text-left"
              style={{ borderBottom: '1px solid #E4E1D6' }}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">settings</span>
                <p className="text-[15px] text-ink">{t('profile.settings')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
            </button>
            <button
              onClick={() => navigate('/reputation')}
              className="w-full flex items-center justify-between p-4 min-h-[56px] transition-colors text-left"
              style={{ borderBottom: '1px solid #E4E1D6' }}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">verified_user</span>
                <p className="text-[15px] text-ink">{t('profile.reputation')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
            </button>
            <button
              onClick={() => navigate('/insights')}
              className="w-full flex items-center justify-between p-4 min-h-[56px] transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">analytics</span>
                <p className="text-[15px] text-ink">{t('profile.aiInsights')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default ProfilePage;
