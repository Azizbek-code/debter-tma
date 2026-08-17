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
  const roleLabel = profile?.role === 'shop_owner' ? t('profile.roleShopOwner') : t('profile.roleUser');

  return (
    <div style={{ background: '#EDEAE0' }} className="min-h-screen">
      <div className="px-4 pt-4 space-y-4 max-w-lg mx-auto pb-28">

        {/* ── Profile Header ── */}
        <section className="bg-white rounded-2xl p-6 shadow-card flex flex-col items-center text-center">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center font-display font-bold text-[28px] mb-3"
            style={{ background: '#E7F1F0', color: '#14505E' }}
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
          <h1 className="font-display font-bold text-[20px] text-ink leading-tight">
            {displayName}
          </h1>
          <p className="text-[14px] text-ink-soft mt-1 truncate max-w-full">
            {profile?.business_name || '—'}
          </p>
          <Badge tone="primary" className="mt-2">{roleLabel}</Badge>
          <button
            onClick={() => setEditing(!editing)}
            aria-label={t('profile.edit')}
            aria-expanded={editing}
            className="mt-4 w-full h-10 rounded-xl flex items-center justify-center gap-2 text-[13px] font-medium transition-all active:scale-[0.97]"
            style={{
              background: editing ? '#E7F1F0' : '#F7F6F1',
              color: '#14505E',
              border: '1px solid #E4E1D6',
            }}
          >
            <span className="material-symbols-outlined text-lg">
              {editing ? 'close' : 'edit'}
            </span>
            {editing ? t('profile.cancel') : t('profile.edit')}
          </button>
        </section>

        {/* ── Stats Row ── */}
        {stats && (
          <section className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl p-4 shadow-card text-center">
              <p className="font-display font-bold text-[17px] text-owed tabular-nums">
                {formatMoneyLocale(stats.total_debt)}
              </p>
              <p className="text-[11px] text-ink-faint uppercase mt-1 font-medium">
                {t('profile.totalDebt')}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-card text-center">
              <p className="font-display font-bold text-[17px] text-paid tabular-nums">
                {formatMoneyLocale(stats.total_paid)}
              </p>
              <p className="text-[11px] text-ink-faint uppercase mt-1 font-medium">
                {t('profile.totalPaid')}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-card text-center">
              <p className="font-display font-bold text-[17px] text-ink tabular-nums">
                {stats.customer_count}
              </p>
              <p className="text-[11px] text-ink-faint uppercase mt-1 font-medium">
                {t('profile.customers')}
              </p>
            </div>
          </section>
        )}

        {/* ── Edit Form ── */}
        {editing && (
          <section className="bg-white rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
            <h3 className="font-display font-semibold text-[16px] text-ink">
              {t('profile.editTitle')}
            </h3>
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

        {/* ── Account Info ── */}
        <section>
          <h3 className="px-1 mb-2 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('profile.accountInfo')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden divide-y" style={{ borderColor: '#E4E1D6' }}>
            {profile?.phone && (
              <div className="flex items-center gap-3 p-4">
                <span className="material-symbols-outlined text-teal-700 text-xl">phone</span>
                <p className="text-[15px] text-ink">{profile.phone}</p>
              </div>
            )}
            {profile?.email && !profile.email.startsWith('tg_') && (
              <div className="flex items-center gap-3 p-4">
                <span className="material-symbols-outlined text-teal-700 text-xl">email</span>
                <p className="text-[15px] text-ink truncate">{profile.email}</p>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">telegram</span>
                <p className="text-[15px] text-ink">{t('profile.connectedTelegram')}</p>
              </div>
              <Badge tone="success">{t('profile.active')}</Badge>
            </div>
            {profile?.created_at && (
              <div className="flex items-center gap-3 p-4">
                <span className="material-symbols-outlined text-teal-700 text-xl">calendar_today</span>
                <div>
                  <p className="text-[15px] text-ink">{t('profile.registered')}</p>
                  <p className="text-[12px] text-ink-faint">{formatDateLocale(profile.created_at)}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ── Quick Links ── */}
        <section>
          <h3 className="px-1 mb-2 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('profile.quickLinks')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden divide-y" style={{ borderColor: '#E4E1D6' }}>
            <button
              onClick={() => navigate('/settings')}
              className="w-full flex items-center justify-between p-4 min-h-[52px] active:bg-surface-input transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">settings</span>
                <p className="text-[15px] text-ink">{t('profile.settings')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint text-xl">chevron_right</span>
            </button>
            <button
              onClick={() => navigate('/reputation')}
              className="w-full flex items-center justify-between p-4 min-h-[52px] active:bg-surface-input transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">verified_user</span>
                <p className="text-[15px] text-ink">{t('profile.reputation')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint text-xl">chevron_right</span>
            </button>
            <button
              onClick={() => navigate('/insights')}
              className="w-full flex items-center justify-between p-4 min-h-[52px] active:bg-surface-input transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">analytics</span>
                <p className="text-[15px] text-ink">{t('profile.aiInsights')}</p>
              </div>
              <span className="material-symbols-outlined text-ink-faint text-xl">chevron_right</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default ProfilePage;
