import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { hapticNotification } from '../lib/telegram';
import { getLocalKeys, registerKeys, recoverKeys, clearLocalKeys } from '../lib/encryption';
import { getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import { changeLanguage } from '../i18n';
import { useTheme } from '../lib/theme';
import { api } from '../lib/api';
import { setCurrency, getCurrency } from '../lib/currency';
import { Modal, Input, Button, Badge } from '../components/ui';

const CURRENCY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'UZS', label: "UZS — so'm" },
  { value: 'KGS', label: 'KGS — som' },
  { value: 'USD', label: 'USD — $' },
];

function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [hasKeys, setHasKeys] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [showPassphraseModal, setShowPassphraseModal] = useState<'setup' | 'recover' | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currency, setCurrencyState] = useState(getCurrency());
  const [savingCurrency, setSavingCurrency] = useState(false);

  useEffect(() => {
    checkState();
    api.getProfile()
      .then((p: any) => {
        if (p?.currency) {
          setCurrency(p.currency);
          setCurrencyState(p.currency);
        }
      })
      .catch(() => null);
  }, []);

  async function handleCurrencyChange(value: string) {
    setCurrencyState(value);
    setSavingCurrency(true);
    try {
      const res: any = await api.updateProfile({ currency: value });
      setCurrency(value);
      setSuccess(res?.converted ? t('settings.currencyConverted') : t('settings.currencyUpdated'));
      hapticNotification('success');
    } catch (e: any) {
      setError(e?.message || 'Failed to update currency');
      hapticNotification('error');
    } finally {
      setSavingCurrency(false);
    }
  }

  async function checkState() {
    const keys = await getLocalKeys();
    setHasKeys(!!keys);
    const pending = await getPendingTransactions();
    setPendingCount(pending.length);
  }

  async function handleSetupEncryption() {
    if (!passphrase || passphrase.length < 6) {
      setError(t('settings.passwordMinLength'));
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError(t('settings.passwordsMismatch'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await registerKeys(passphrase);
      setHasKeys(true);
      setShowPassphraseModal(null);
      setPassphrase('');
      setConfirmPassphrase('');
      setSuccess(t('settings.keysCreated'));
      hapticNotification('success');
    } catch (e: any) {
      setError(e.message || t('settings.errorOccurred'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRecoverKeys() {
    if (!passphrase) {
      setError(t('settings.enterPassword'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await recoverKeys(passphrase);
      setHasKeys(true);
      setShowPassphraseModal(null);
      setPassphrase('');
      setSuccess(t('settings.keysRecovered'));
      hapticNotification('success');
    } catch (e: any) {
      setError(e.message || t('settings.wrongPassword'));
    } finally {
      setLoading(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const count = await syncPendingTransactions();
      if (count > 0) {
        setSuccess(t('settings.syncedCount', { count }));
        hapticNotification('success');
      } else {
        setSuccess(t('settings.nothingToSync'));
      }
      await checkState();
    } catch {
      setError(t('settings.syncError'));
    } finally {
      setSyncing(false);
    }
  }

  async function handleClearKeys() {
    if (!confirm(t('settings.deleteKeysConfirm'))) return;
    await clearLocalKeys();
    setHasKeys(false);
    setSuccess(t('settings.keysDeleted'));
    hapticNotification('warning');
  }

  const themeOptions: Array<{ value: 'light' | 'dark' | 'system'; label: string; icon: string }> = [
    { value: 'light', label: t('settings.themeLight'), icon: 'light_mode' },
    { value: 'dark', label: t('settings.themeDark'), icon: 'dark_mode' },
    { value: 'system', label: t('settings.themeSystem'), icon: 'settings_brightness' },
  ];

  return (
    <div style={{ background: '#EDEAE0' }} className="min-h-screen">
      <div className="px-5 pt-4 space-y-5 max-w-lg mx-auto pb-28">
        {/* Success Toast */}
        {success && (
          <div className="rounded-2xl p-3.5 flex items-center gap-2.5 animate-fade-in" style={{ background: '#E4F2E7' }} role="status">
            <span className="material-symbols-outlined text-paid fill-1 text-lg">check_circle</span>
            <span className="text-[13px] font-medium text-paid">{success}</span>
          </div>
        )}

        {/* Security Section */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('settings.security')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden" style={{ borderColor: '#E4E1D6' }}>
            {/* Encryption status */}
            <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">lock</span>
                <div>
                  <p className="font-medium text-[15px] text-ink">{t('settings.encryption')}</p>
                  <p className="text-[12px] text-ink-faint mt-0.5">
                    {hasKeys ? t('settings.keysActive') : t('settings.keysNotSet')}
                  </p>
                </div>
              </div>
              <Badge tone={hasKeys ? 'success' : 'error'}>
                {hasKeys ? t('settings.active') : t('settings.inactive')}
              </Badge>
            </div>

            {!hasKeys ? (
              <>
                <button
                  onClick={() => { setShowPassphraseModal('setup'); setError(''); }}
                  className="w-full flex items-center justify-between p-4 transition-colors text-left"
                  style={{ background: '#F7F6F1' }}
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-teal-700 text-xl">add_circle</span>
                    <p className="font-medium text-[15px] text-ink">{t('settings.createKeys')}</p>
                  </div>
                  <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
                </button>
                <button
                  onClick={() => { setShowPassphraseModal('recover'); setError(''); }}
                  className="w-full flex items-center justify-between p-4 transition-colors text-left"
                  style={{ background: '#F7F6F1' }}
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-teal-700 text-xl">key</span>
                    <p className="font-medium text-[15px] text-ink">{t('settings.recoverKeys')}</p>
                  </div>
                  <span className="material-symbols-outlined text-ink-faint/50 text-lg">chevron_right</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleClearKeys}
                className="w-full flex items-center justify-between p-4 transition-colors text-left"
                style={{ background: '#FBE6E2' }}
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-owed text-xl">delete</span>
                  <p className="font-medium text-[15px] text-owed">{t('settings.deleteKeys')}</p>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Sync Section */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('settings.sync')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card overflow-hidden" style={{ borderColor: '#E4E1D6' }}>
            <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">sync</span>
                <div>
                  <p className="font-medium text-[15px] text-ink">{t('settings.pendingActions')}</p>
                  <p className="text-[12px] text-ink-faint mt-0.5">{t('settings.offlineTransactions')}</p>
                </div>
              </div>
              <span className={`font-display font-bold text-[15px] tabular-nums ${pendingCount > 0 ? 'text-owed' : 'text-paid'}`}>
                {pendingCount}
              </span>
            </div>

            <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid #E4E1D6' }}>
              <div className="flex items-center gap-3">
                <span className={`material-symbols-outlined text-xl ${navigator.onLine ? 'text-paid' : 'text-owed'}`}>
                  {navigator.onLine ? 'wifi' : 'wifi_off'}
                </span>
                <p className="font-medium text-[15px] text-ink">{t('settings.internetStatus')}</p>
              </div>
              <Badge tone={navigator.onLine ? 'success' : 'error'}>
                {navigator.onLine ? t('settings.internetYes') : t('settings.internetNo')}
              </Badge>
            </div>

            {pendingCount > 0 && (
              <button
                onClick={handleSync}
                disabled={syncing || !navigator.onLine}
                className="w-full flex items-center justify-center gap-2 p-4 min-h-[44px] text-teal-700 font-medium text-[14px] disabled:opacity-40"
              >
                <span className={`material-symbols-outlined text-lg ${syncing ? 'animate-spin' : ''}`}>sync</span>
                {syncing ? t('settings.syncing') : t('settings.syncNow')}
              </button>
            )}
          </div>
        </div>

        {/* Language Section */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('settings.language')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">language</span>
                <p className="font-medium text-[15px] text-ink">{t('settings.language')}</p>
              </div>
              <select
                value={i18n.language}
                onChange={(e) => changeLanguage(e.target.value)}
                aria-label={t('settings.language')}
                className="min-h-[44px] rounded-lg px-3 py-1.5 text-[14px] text-ink outline-none"
                style={{ background: '#F7F6F1' }}
              >
                <option value="ru">Русский</option>
                <option value="uz">O'zbekcha</option>
              </select>
            </div>
          </div>
        </div>

        {/* Currency Section */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">Currency</h3>
          <div className="bg-white rounded-2xl shadow-card p-4">
            <div className="flex items-center gap-3 mb-3">
              <span className="material-symbols-outlined text-teal-700 text-xl">currency_exchange</span>
              <p className="font-medium text-[15px] text-ink">Currency</p>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Currency">
              {CURRENCY_OPTIONS.map((option) => {
                const selected = currency === option.value;
                return (
                  <button
                    key={option.value}
                    role="radio"
                    aria-checked={selected}
                    disabled={savingCurrency}
                    onClick={() => handleCurrencyChange(option.value)}
                    className={`flex items-center justify-center gap-1 min-h-[44px] rounded-xl border-2 transition-all active:scale-[0.97] disabled:opacity-50 ${
                      selected
                        ? 'border-teal-700 bg-teal-700/10 text-teal-700'
                        : 'text-ink-faint'
                    }`}
                    style={!selected ? { borderColor: '#E4E1D6' } : undefined}
                  >
                    <span className="text-[14px] font-semibold">{option.value}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Theme Section */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('settings.theme')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card p-4">
            <div className="flex items-center gap-3 mb-3">
              <span className="material-symbols-outlined text-teal-700 text-xl">palette</span>
              <p className="font-medium text-[15px] text-ink">{t('settings.theme')}</p>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('settings.theme')}>
              {themeOptions.map((option) => {
                const selected = theme === option.value;
                return (
                  <button
                    key={option.value}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(option.value)}
                    className={`flex flex-col items-center justify-center gap-1.5 min-h-[72px] rounded-xl border-2 transition-all active:scale-[0.97] ${
                      selected
                        ? 'border-teal-700 bg-teal-700/10 text-teal-700'
                        : 'text-ink-faint'
                    }`}
                    style={!selected ? { borderColor: '#E4E1D6' } : undefined}
                  >
                    <span className="material-symbols-outlined text-[22px]">{option.icon}</span>
                    <span className="text-[12px] font-medium">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* App Info */}
        <div className="space-y-2">
          <h3 className="px-1 text-[12px] font-medium text-ink-faint uppercase tracking-wider">
            {t('settings.aboutApp')}
          </h3>
          <div className="bg-white rounded-2xl shadow-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-teal-700 text-xl">info</span>
                <p className="font-medium text-[15px] text-ink">{t('settings.version')}</p>
              </div>
              <span className="text-[14px] text-ink-faint tabular-nums">2.1.0</span>
            </div>
          </div>
        </div>

        <p className="text-center text-[12px] text-ink-faint pt-4">
          {t('settings.footer')}
        </p>
      </div>

      {/* Passphrase Modal */}
      <Modal
        open={showPassphraseModal !== null}
        onClose={() => { setShowPassphraseModal(null); setPassphrase(''); setConfirmPassphrase(''); setError(''); }}
        title={showPassphraseModal === 'setup' ? t('settings.createPassphraseTitle') : t('settings.recoverPassphraseTitle')}
        closeLabel={t('common.close')}
      >
        <p className="text-[14px] text-ink-faint">
          {showPassphraseModal === 'setup'
            ? t('settings.createPassphraseHint')
            : t('settings.recoverPassphraseHint')}
        </p>

        {error && (
          <div className="rounded-xl p-3 flex items-center gap-2" style={{ background: '#FBE6E2' }} role="alert">
            <span className="material-symbols-outlined text-owed text-sm">error</span>
            <span className="text-[13px] font-medium text-owed">{error}</span>
          </div>
        )}

        <div className="space-y-4">
          <Input
            type="password"
            placeholder={t('settings.passwordPlaceholder')}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoComplete="new-password"
          />

          {showPassphraseModal === 'setup' && (
            <Input
              type="password"
              placeholder={t('settings.confirmPasswordPlaceholder')}
              value={confirmPassphrase}
              onChange={(e) => setConfirmPassphrase(e.target.value)}
              autoComplete="new-password"
            />
          )}
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => { setShowPassphraseModal(null); setPassphrase(''); setConfirmPassphrase(''); setError(''); }}
          >
            {t('settings.cancel')}
          </Button>
          <Button
            variant="primary"
            fullWidth
            loading={loading}
            onClick={showPassphraseModal === 'setup' ? handleSetupEncryption : handleRecoverKeys}
          >
            {showPassphraseModal === 'setup' ? t('settings.create') : t('settings.recover')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export default SettingsPage;
