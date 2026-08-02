import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserName, hapticNotification } from '../lib/telegram';
import { api, DashboardData } from '../lib/api';
import { formatPhoneInput, formatPhoneDisplay } from '../lib/phone';
import LoadingSpinner from '../components/LoadingSpinner';

interface ProfileInfo {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  business_name?: string;
  role: string;
  language: string;
  telegram_id?: string;
  created_at: string;
}

function ProfilePage() {
  const navigate = useNavigate();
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
    } catch (e: any) {
      setSaveError(e?.message || "Ma'lumotlarni saqlashda xatolik yuz berdi");
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  }

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('uz-UZ', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  if (loading) return <LoadingSpinner />;

  const displayName = profile?.full_name || getUserName();

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {/* Profile Header */}
      <section className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-card">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center">
            <span className="text-2xl font-bold text-white">
              {displayName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1">
            <h1 className="font-bold text-xl text-text-primary dark:text-white">{displayName}</h1>
            {profile?.business_name && (
              <p className="text-[14px] text-primary font-medium mt-0.5">{profile.business_name}</p>
            )}
            <p className="text-[12px] text-text-hint mt-0.5">
              {profile?.role === 'shop_owner' ? "Do'kon egasi" : profile?.role || 'Foydalanuvchi'}
            </p>
          </div>
          <button
            onClick={() => setEditing(!editing)}
            className="w-10 h-10 rounded-full bg-surface-card dark:bg-dark-input flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-primary text-xl">
              {editing ? 'close' : 'edit'}
            </span>
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-border/50 dark:border-dark-border/50">
            <div className="text-center">
              <p className="font-bold text-[18px] text-error tabular-nums">{formatMoney(stats.total_debt)}</p>
              <p className="text-[10px] text-text-hint uppercase mt-0.5">Jami qarz</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-[18px] text-success tabular-nums">{formatMoney(stats.total_paid)}</p>
              <p className="text-[10px] text-text-hint uppercase mt-0.5">To'langan</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-[18px] text-primary tabular-nums">{stats.customer_count}</p>
              <p className="text-[10px] text-text-hint uppercase mt-0.5">Mijozlar</p>
            </div>
          </div>
        )}
      </section>

      {/* Edit Form */}
      {editing && (
        <section className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
          <h3 className="font-semibold text-[16px] text-text-primary dark:text-white">Ma'lumotlarni tahrirlash</h3>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">Ism</label>
            <input
              type="text"
              value={editForm.full_name}
              onChange={(e) => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">Telefon</label>
            <input
              type="tel"
              inputMode="tel"
              value={editForm.phone}
              onChange={(e) => setEditForm(prev => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
              placeholder="+998 90 123 45 67"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">Biznes nomi</label>
            <input
              type="text"
              value={editForm.business_name}
              onChange={(e) => setEditForm(prev => ({ ...prev, business_name: e.target.value }))}
              placeholder="Do'kon nomi"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {saveError && (
            <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
              <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
              <span className="text-[13px] font-medium text-error-dark leading-relaxed">{saveError}</span>
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3.5 bg-primary text-white font-medium text-[15px] rounded-xl shadow-button active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </section>
      )}

      {/* Info Cards */}
      <section className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          Hisob ma'lumotlari
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl divide-y divide-border/50 dark:divide-dark-border/50 overflow-hidden shadow-card">
          {profile?.phone && (
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary text-xl">phone</span>
                <p className="text-[15px] text-text-primary dark:text-white">{profile.phone}</p>
              </div>
            </div>
          )}
          {profile?.email && !profile.email.startsWith('tg_') && (
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary text-xl">email</span>
                <p className="text-[15px] text-text-primary dark:text-white">{profile.email}</p>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">telegram</span>
              <p className="text-[15px] text-text-primary dark:text-white">Telegram orqali ulangan</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-success-bg text-success-text">
              Aktiv
            </span>
          </div>
          {profile?.created_at && (
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary text-xl">calendar_today</span>
                <div>
                  <p className="text-[15px] text-text-primary dark:text-white">Ro'yxatdan o'tgan</p>
                  <p className="text-[12px] text-text-hint">{formatDate(profile.created_at)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quick Links */}
      <section className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          Tezkor havolalar
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl divide-y divide-border/50 dark:divide-dark-border/50 overflow-hidden shadow-card">
          <button
            onClick={() => navigate('/settings')}
            className="w-full flex items-center justify-between p-4 active:bg-surface-card dark:active:bg-dark-input transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">settings</span>
              <p className="text-[15px] text-text-primary dark:text-white">Sozlamalar</p>
            </div>
            <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
          </button>
          <button
            onClick={() => navigate('/reputation')}
            className="w-full flex items-center justify-between p-4 active:bg-surface-card dark:active:bg-dark-input transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">verified_user</span>
              <p className="text-[15px] text-text-primary dark:text-white">Reputatsiya</p>
            </div>
            <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
          </button>
          <button
            onClick={() => navigate('/insights')}
            className="w-full flex items-center justify-between p-4 active:bg-surface-card dark:active:bg-dark-input transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">analytics</span>
              <p className="text-[15px] text-text-primary dark:text-white">AI Tahlil</p>
            </div>
            <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export default ProfilePage;
