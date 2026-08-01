import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { hapticNotification } from '../lib/telegram';
import { getLocalKeys, registerKeys, recoverKeys, clearLocalKeys } from '../lib/encryption';
import { getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import { changeLanguage } from '../i18n';

function SettingsPage() {
  const { t, i18n } = useTranslation();
  const [hasKeys, setHasKeys] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [showPassphraseModal, setShowPassphraseModal] = useState<'setup' | 'recover' | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    checkState();
  }, []);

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

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {/* Success Toast */}
      {success && (
        <div className="bg-success-bg rounded-2xl p-3.5 flex items-center gap-2.5 animate-fade-in">
          <span className="material-symbols-outlined text-success fill-1 text-lg">check_circle</span>
          <span className="text-[13px] font-medium text-success-text">{success}</span>
        </div>
      )}

      {/* Security Section */}
      <div className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          {t('settings.security')}
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl divide-y divide-border/50 dark:divide-dark-border/50 overflow-hidden shadow-card">
          {/* Encryption status */}
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">lock</span>
              <div>
                <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.encryption')}</p>
                <p className="text-[12px] text-text-hint mt-0.5">
                  {hasKeys ? t('settings.keysActive') : t('settings.keysNotSet')}
                </p>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-medium ${
              hasKeys ? 'bg-success-bg text-success-text' : 'bg-error-bg text-error-dark'
            }`}>
              {hasKeys ? t('settings.active') : t('settings.inactive')}
            </span>
          </div>

          {!hasKeys ? (
            <>
              <button
                onClick={() => { setShowPassphraseModal('setup'); setError(''); }}
                className="w-full flex items-center justify-between p-4 hover:bg-surface-card dark:hover:bg-dark-input transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary text-xl">add_circle</span>
                  <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.createKeys')}</p>
                </div>
                <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
              </button>
              <button
                onClick={() => { setShowPassphraseModal('recover'); setError(''); }}
                className="w-full flex items-center justify-between p-4 hover:bg-surface-card dark:hover:bg-dark-input transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary text-xl">key</span>
                  <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.recoverKeys')}</p>
                </div>
                <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
              </button>
            </>
          ) : (
            <button
              onClick={handleClearKeys}
              className="w-full flex items-center justify-between p-4 hover:bg-error-bg/50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-error text-xl">delete</span>
                <p className="font-medium text-[15px] text-error">{t('settings.deleteKeys')}</p>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Sync Section */}
      <div className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          {t('settings.sync')}
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl divide-y divide-border/50 dark:divide-dark-border/50 overflow-hidden shadow-card">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">sync</span>
              <div>
                <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.pendingActions')}</p>
                <p className="text-[12px] text-text-hint mt-0.5">{t('settings.offlineTransactions')}</p>
              </div>
            </div>
            <span className={`font-semibold text-[15px] tabular-nums ${pendingCount > 0 ? 'text-error' : 'text-success'}`}>
              {pendingCount}
            </span>
          </div>

          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className={`material-symbols-outlined text-xl ${navigator.onLine ? 'text-success' : 'text-error'}`}>
                {navigator.onLine ? 'wifi' : 'wifi_off'}
              </span>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.internetStatus')}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-medium ${
              navigator.onLine ? 'bg-success-bg text-success-text' : 'bg-error-bg text-error-dark'
            }`}>
              {navigator.onLine ? t('settings.internetYes') : t('settings.internetNo')}
            </span>
          </div>

          {pendingCount > 0 && (
            <button
              onClick={handleSync}
              disabled={syncing || !navigator.onLine}
              className="w-full flex items-center justify-center gap-2 p-4 text-primary font-medium text-[14px] disabled:opacity-40"
            >
              <span className={`material-symbols-outlined text-lg ${syncing ? 'animate-spin' : ''}`}>sync</span>
              {syncing ? t('settings.syncing') : t('settings.syncNow')}
            </button>
          )}
        </div>
      </div>

      {/* Language Section */}
      <div className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          {i18n.language === 'ru' ? 'Язык' : 'Til'}
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl overflow-hidden shadow-card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">language</span>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{i18n.language === 'ru' ? 'Язык' : 'Til'}</p>
            </div>
            <select
              value={i18n.language}
              onChange={(e) => changeLanguage(e.target.value)}
              className="bg-surface-card dark:bg-dark-input rounded-lg px-3 py-1.5 text-[14px] text-text-primary dark:text-white outline-none"
            >
              <option value="ru">Русский</option>
              <option value="uz">O'zbekcha</option>
            </select>
          </div>
        </div>
      </div>

      {/* App Info */}
      <div className="space-y-2">
        <h3 className="px-1 text-[12px] font-medium text-text-hint tracking-wider uppercase">
          {t('settings.aboutApp')}
        </h3>
        <div className="bg-white dark:bg-dark-card rounded-2xl overflow-hidden shadow-card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-xl">info</span>
              <p className="font-medium text-[15px] text-text-primary dark:text-white">{t('settings.version')}</p>
            </div>
            <span className="text-[14px] text-text-hint tabular-nums">2.1.0</span>
          </div>
        </div>
      </div>

      <p className="text-center text-[12px] text-text-hint pt-4">
        {t('settings.footer')}
      </p>

      {/* Passphrase Modal */}
      {showPassphraseModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end justify-center animate-fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-dark-bg rounded-t-3xl p-6 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-text-primary dark:text-white">
                {showPassphraseModal === 'setup' ? t('settings.createPassphraseTitle') : t('settings.recoverPassphraseTitle')}
              </h3>
              <button
                onClick={() => { setShowPassphraseModal(null); setPassphrase(''); setConfirmPassphrase(''); setError(''); }}
                className="p-2 text-text-hint rounded-xl hover:bg-surface-card"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-[14px] text-text-hint">
              {showPassphraseModal === 'setup'
                ? t('settings.createPassphraseHint')
                : t('settings.recoverPassphraseHint')}
            </p>

            {error && (
              <div className="bg-error-bg rounded-xl p-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-error text-sm">error</span>
                <span className="text-[13px] font-medium text-error-dark">{error}</span>
              </div>
            )}

            <input
              type="password"
              placeholder={t('settings.passwordPlaceholder')}
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              className="w-full h-12 px-4 bg-surface-card dark:bg-dark-card rounded-xl text-text-primary dark:text-white text-[15px] outline-none focus:ring-2 focus:ring-primary/20"
            />

            {showPassphraseModal === 'setup' && (
              <input
                type="password"
                placeholder={t('settings.confirmPasswordPlaceholder')}
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                className="w-full h-12 px-4 bg-surface-card dark:bg-dark-card rounded-xl text-text-primary dark:text-white text-[15px] outline-none focus:ring-2 focus:ring-primary/20"
              />
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => { setShowPassphraseModal(null); setPassphrase(''); setConfirmPassphrase(''); setError(''); }}
                className="flex-1 py-3.5 rounded-xl font-medium text-[15px] text-text-secondary bg-surface-card dark:bg-dark-card active:scale-[0.97] transition-transform"
              >
                {t('settings.cancel')}
              </button>
              <button
                onClick={showPassphraseModal === 'setup' ? handleSetupEncryption : handleRecoverKeys}
                disabled={loading}
                className="flex-1 py-3.5 bg-primary text-white rounded-xl font-medium text-[15px] disabled:opacity-50 active:scale-[0.97] transition-transform shadow-button"
              >
                {loading ? (
                  <span className="material-symbols-outlined animate-spin text-lg">sync</span>
                ) : showPassphraseModal === 'setup' ? t('settings.create') : t('settings.recover')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SettingsPage;
