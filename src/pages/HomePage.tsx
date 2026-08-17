import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, DashboardData, VoiceCandidate, RecentActivity, Debtor, handleLimitError } from '../lib/api';
import { getUserName, hapticNotification, hapticImpact } from '../lib/telegram';
import { diagnoseMicDenial, getTelegramPlatform } from '../lib/microphone';
import { cacheDashboard, getCachedDashboard, getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import { PageSkeleton, FirstVisitHint } from '../components/ui';
import ErrorBanner from '../components/ui/ErrorBanner';
import { useSubscription } from '../lib/subscription';
import { formatMoney, formatRelativeDay } from '../lib/format';
import { currencySuffix } from '../lib/currency';
import VoiceFab from '../components/VoiceFab';

type VoiceStep = 'idle' | 'recording' | 'processing' | 'result';

function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canUse } = useSubscription();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [searchQuery] = useState('');
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [apiError, setApiError] = useState('');
  const touchStartRef = useRef<number | null>(null);

  const [voiceStep, setVoiceStep] = useState<VoiceStep>('idle');
  const [transcript, setTranscript] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<VoiceCandidate | null>(null);
  const [newCustomerName, setNewCustomerName] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [typeInput, setTypeInput] = useState<'debt' | 'payment'>('debt');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const savingRef = useRef(false);

  useEffect(() => {
    loadDashboard();
    checkPending();
    loadRecentActivity();
    loadDebtors();
  }, [reloadKey]);

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === 'visible') {
        loadDashboard();
        loadRecentActivity();
        loadDebtors();
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  async function checkPending() {
    const pending = await getPendingTransactions();
    setPendingCount(pending.length);
    if (pending.length > 0 && navigator.onLine) {
      const synced = await syncPendingTransactions();
      if (synced > 0) {
        setPendingCount(prev => prev - synced);
        loadDashboard();
      }
    }
  }

  async function loadDashboard() {
    try {
      const data = await api.getDashboard();
      setDashboard(data);
      setApiError('');
      cacheDashboard(data);
    } catch {
      const cached = await getCachedDashboard();
      if (cached) setDashboard(cached);
      setApiError('Dashboard yuklanmadi');
    } finally {
      setLoading(false);
    }
  }

  async function loadRecentActivity() {
    try {
      const list = await api.getRecentActivity(10);
      setRecentActivity(list);
    } catch {
      setRecentActivity([]);
    }
  }

  async function loadDebtors() {
    try {
      const list = await api.getTopDebtors(5);
      setDebtors(list);
    } catch {
      setDebtors([]);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    setPullDistance(0);
    await Promise.all([loadDashboard(), loadRecentActivity(), loadDebtors(), checkPending()]);
    setRefreshing(false);
  }

  function onTouchStart(e: React.TouchEvent) {
    if (refreshing || window.scrollY > 0) return;
    touchStartRef.current = e.touches[0].clientY;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (touchStartRef.current === null || refreshing || window.scrollY > 0) return;
    const delta = e.touches[0].clientY - touchStartRef.current;
    if (delta > 0) setPullDistance(Math.min(80, delta * 0.5));
  }

  function onTouchEnd() {
    touchStartRef.current = null;
    if (pullDistance >= 55) { hapticImpact('light'); handleRefresh(); }
    else setPullDistance(0);
  }

  function formatActivityDate(dateStr: string): string {
    const date = new Date(dateStr);
    const time = date.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
    return `${formatRelativeDay(dateStr)}, ${time}`;
  }

  const filteredRecent = recentActivity.filter((a) =>
    a.customer_name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  // ===== VOICE RECORDING =====
  function handleMicPress() {
    if (!canUse('ai_voice')) {
      hapticImpact('medium');
      navigate('/subscription');
      return;
    }
    if (voiceStep === 'processing') return;
    if (voiceStep === 'recording') stopRecording();
    else startRecording();
  }

  useEffect(() => {
    return () => {
      const mediaRecorder = mediaRecorderRef.current;
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.onstop = null;
        mediaRecorder.stop();
      }
    };
  }, []);

  async function startRecording() {
    try {
      hapticImpact('heavy');
      setVoiceError('');

      if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
        setVoiceError(t('home.micNotSupported'));
        hapticNotification('error');
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch (err) {
        console.error('[mic] getUserMedia failed', err);
        const diag = await diagnoseMicDenial();
        const platform = getTelegramPlatform();
        if (diag === 'unsupported_platform') {
          setVoiceError(`Telegram Desktop (${platform}) — mikrofon ishlamaydi. Iltimos, telefon yoki brauzerdan foydalaning.`);
        } else if (diag === 'denied') {
          setVoiceError('Mikrofn ruxsati rad etilgan. Iltimos, brauzer sozlamalaridan ruxsat bering.');
        } else {
          setVoiceError(t('home.micError'));
        }
        hapticNotification('error');
        return;
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setVoiceStep('processing');
        try {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm;codecs=opus' });
          const result = await api.sendVoice(blob);
          if (result?.extracted) {
            const ext = result.extracted;
            setTranscript(result.transcription || '');
            if (ext.customer_name) {
              setCustomerQuery(ext.customer_name);
              if (ext.matched_customer) {
                setSelectedCustomer({ id: ext.matched_customer.id, name: ext.matched_customer.name, phone: ext.matched_customer.phone });
              }
            }
            if (ext.amount) setAmountInput(String(Math.round(ext.amount)));
            if (ext.type) setTypeInput(ext.type);
            setVoiceStep('result');
          } else {
            setVoiceError(t('home.nothingDetected'));
            setVoiceStep('idle');
          }
        } catch (err: any) {
          if (handleLimitError(err)) return;
          setVoiceError(err?.message || t('home.voiceError'));
          hapticNotification('error');
          setVoiceStep('idle');
        }
      };

      mediaRecorder.start();
      setVoiceStep('recording');
    } catch (err) {
      console.error('[mic] startRecording', err);
      setVoiceError(t('home.micError'));
      hapticNotification('error');
    }
  }

  function stopRecording() {
    const mediaRecorder = mediaRecorderRef.current;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      hapticImpact('medium');
      mediaRecorder.stop();
    }
  }

  function resetVoice() {
    setVoiceStep('idle');
    setTranscript('');
    setCustomerQuery('');
    setSelectedCustomer(null);
    setNewCustomerName(null);
    setAmountInput('');
    setTypeInput('debt');
    setSaving(false);
    setSaved(false);
    setVoiceError('');
    savingRef.current = false;
  }

  async function handleConfirm() {
    if (savingRef.current) return;
    const amount = parseInt(amountInput, 10);
    if (!amount || amount <= 0) { setVoiceError(t('home.enterAmount')); return; }
    if (!customerQuery.trim()) { setVoiceError(t('home.enterCustomerName')); return; }

    savingRef.current = true;
    setSaving(true);
    setVoiceError('');

    try {
      let customerId = selectedCustomer?.id || '';
      if (!customerId && newCustomerName) {
        const newCust = await api.createCustomer({ name: customerQuery.trim() });
        customerId = newCust.id;
      }
      if (!customerId) { setVoiceError(t('home.selectCustomer')); setSaving(false); savingRef.current = false; return; }

      await api.addTransaction({
        customer_id: customerId,
        type: typeInput,
        amount,
        description: transcript || undefined,
      });
      hapticNotification('success');
      setSaved(true);
      loadDashboard();
      loadRecentActivity();
      loadDebtors();
      setTimeout(resetVoice, 1500);
    } catch (err: any) {
      if (handleLimitError(err)) return;
      setVoiceError(err?.message || t('toast.error'));
      hapticNotification('error');
      setSaving(false);
      savingRef.current = false;
    }
  }

  if (loading) return <PageSkeleton />;

  const outstanding = dashboard ? Math.round(dashboard.outstanding_debt ?? 0) : 0;
  const userName = getUserName();

  return (
    <div
      className="min-h-dvh pb-28"
      style={{ background: '#EDEAE0' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {pullDistance > 0 && (
        <div className="flex justify-center py-2" style={{ height: pullDistance }}>
          <span className={`material-symbols-outlined text-teal-700 ${refreshing ? 'animate-spin' : ''}`}>
            {refreshing ? 'sync' : 'refresh'}
          </span>
        </div>
      )}

      <div className="px-5 pt-4 space-y-5 max-w-lg mx-auto">
        {/* Greeting */}
        <p className="text-sm font-medium text-ink-soft">
          {t('home.greeting')} <b className="text-ink">{userName}</b> 👋
        </p>

        {/* ===== BALANCE CARD ===== */}
        {dashboard && (
          <div className="relative overflow-hidden rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, #14505E 0%, #1F6E7D 100%)' }}>
            <div className="absolute right-[-10px] top-[-10px] w-[90px] h-[90px] opacity-10"
              style={{
                background: 'repeating-linear-gradient(45deg, #fff 0 6px, transparent 6px 14px)',
                borderRadius: '50%',
              }}
            />
            <p className="text-[12px] text-white/70 font-medium">{t('home.outstandingDebt')}</p>
            <p className="font-display text-[32px] font-extrabold text-white mt-1.5 tabular-nums">
              {formatMoney(outstanding)} <span className="text-[16px] font-semibold">{currencySuffix()}</span>
            </p>
            <div className="flex gap-2.5 mt-4">
              <div className="flex-1 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.12)' }}>
                <p className="text-[11px] text-white/80">{t('home.totalDebt')}</p>
                <p className="font-display text-[15px] font-bold text-white mt-0.5 tabular-nums">
                  {formatMoney(Math.round(dashboard.total_debt ?? 0))}
                </p>
              </div>
              <div className="flex-1 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.12)' }}>
                <p className="text-[11px] text-white/80">{t('home.totalPaid')}</p>
                <p className="font-display text-[15px] font-bold text-white mt-0.5 tabular-nums">
                  {formatMoney(Math.round(dashboard.total_paid ?? 0))}
                </p>
              </div>
            </div>
          </div>
        )}

        {pendingCount > 0 && (
          <div className="flex items-center gap-2 bg-saffron-100 rounded-xl px-4 py-2.5">
            <span className="material-symbols-outlined text-saffron-600 text-base">sync</span>
            <span className="text-[13px] font-medium text-saffron-700">{pendingCount} {t('home.pendingSync')}</span>
          </div>
        )}

        {apiError ? (
          <ErrorBanner message={t('subscription.loadError')} onRetry={() => setReloadKey((k) => k + 1)} retryLabel={t('common.retry')} />
        ) : (
          <>
            {/* Voice result */}
            {voiceStep === 'result' && (
              <section className="bg-white rounded-2xl p-5 shadow-card space-y-4 animate-fade-in">
                {transcript && (
                  <div className="bg-paper rounded-xl p-4 italic text-[14px] text-ink-soft" style={{ background: '#F7F6F1' }}>
                    "{transcript}"
                  </div>
                )}
                <div className="rounded-xl p-4" style={{ background: '#E7F1F0' }}>
                  <p className="text-[11px] font-bold text-teal-700 uppercase tracking-wider mb-2.5">{t('home.extractedData')}</p>
                  <div className="space-y-2">
                    <div className="flex justify-between text-[13px]">
                      <span className="text-ink-soft">{t('home.customerLabel')}</span>
                      <span className="font-bold font-display">{selectedCustomer?.name || customerQuery}</span>
                    </div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-ink-soft">{t('home.amountLabel')}</span>
                      <span className="font-bold font-display">{amountInput ? `${formatMoney(parseInt(amountInput))} ${currencySuffix()}` : '—'}</span>
                    </div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-ink-soft">{t('home.typeLabel')}</span>
                      <span className="font-bold font-display">{typeInput === 'debt' ? t('home.debt') : t('home.payment')}</span>
                    </div>
                  </div>
                </div>

                {voiceError && (
                  <div className="flex items-start gap-2 bg-owed-bg rounded-xl p-3">
                    <span className="material-symbols-outlined text-owed text-base mt-0.5">error</span>
                    <span className="text-[13px] font-medium text-owed leading-relaxed">{voiceError}</span>
                  </div>
                )}

                {saved && (
                  <div className="flex items-center gap-2 text-paid">
                    <span className="material-symbols-outlined text-sm">check_circle</span>
                    <span className="text-[13px] font-medium">{t('home.saved')}</span>
                  </div>
                )}

                <div className="flex gap-3">
                  <button onClick={resetVoice} disabled={saving}
                    className="flex-1 py-3 rounded-xl font-medium text-[14px] text-ink-soft active:scale-[0.97] transition-transform disabled:opacity-50"
                    style={{ background: '#F0EDE4' }}>
                    {t('common.cancel')}
                  </button>
                  <button onClick={handleConfirm} disabled={saving}
                    className="flex-1 py-3 bg-teal-700 text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-2 disabled:opacity-50">
                    {saving ? <span className="material-symbols-outlined text-lg animate-spin">sync</span>
                      : <span className="material-symbols-outlined text-lg">check</span>}
                    {t('common.confirm')}
                  </button>
                </div>
              </section>
            )}

            {/* Quick Actions */}
            <section className="grid grid-cols-2 gap-3">
              <button onClick={() => navigate('/add?type=debt')}
                className="flex items-center gap-3 p-4 bg-white rounded-2xl active:scale-[0.97] transition-transform shadow-card">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#FBE6E2' }}>
                  <span className="material-symbols-outlined text-owed text-xl">add</span>
                </div>
                <div className="text-left">
                  <p className="font-semibold text-[14px] text-ink">{t('home.addDebt')}</p>
                  <p className="text-[11px] text-ink-faint">{t('home.newDebt')}</p>
                </div>
              </button>
              <button onClick={() => navigate('/add?type=payment')}
                className="flex items-center gap-3 p-4 bg-white rounded-2xl active:scale-[0.97] transition-transform shadow-card">
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#E4F2E7' }}>
                  <span className="material-symbols-outlined text-paid text-xl">payments</span>
                </div>
                <div className="text-left">
                  <p className="font-semibold text-[14px] text-ink">{t('home.payment')}</p>
                  <p className="text-[11px] text-ink-faint">{t('home.addPayment')}</p>
                </div>
              </button>
            </section>

            {/* Debtors */}
            {debtors.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display font-bold text-[15px] text-ink">{t('home.debtorsTitle')}</h2>
                  <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-saffron-600">
                    {t('home.viewAll')} →
                  </button>
                </div>
                <div className="space-y-2.5">
                  {debtors.map((d) => (
                    <div key={d.id} className="bg-white rounded-2xl p-3.5 border flex items-center gap-3" style={{ borderColor: '#E4E1D6' }}>
                      <div className="w-[42px] h-[42px] rounded-full flex items-center justify-center shrink-0 font-display font-bold text-[14px]"
                        style={{ background: '#E7F1F0', color: '#14505E' }}>
                        {d.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-ink truncate">{d.name}</p>
                        <p className="text-[11.5px] text-ink-faint mt-0.5">
                          {formatMoney(d.outstanding)} {currencySuffix()}
                        </p>
                      </div>
                      <button onClick={() => navigate(`/add?customer=${d.id}&type=payment`)}
                        className="px-4 py-2 rounded-xl bg-paid text-white text-[13px] font-medium active:scale-[0.95] transition-transform shrink-0">
                        {t('home.pay')}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Activity */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-bold text-[15px] text-ink">{t('home.recentTitle')}</h2>
                <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-saffron-600">
                  {t('home.viewAll')} →
                </button>
              </div>

              {filteredRecent.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center shadow-card">
                  <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3" style={{ background: '#E7F1F0' }}>
                    <span className="material-symbols-outlined text-teal-500 text-2xl">receipt_long</span>
                  </div>
                  <p className="text-[14px] text-ink-soft">{t('home.noRecentActivity')}</p>
                  <p className="text-[12px] text-ink-faint mt-1">{t('home.plusHint')}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredRecent.map((item) => {
                    const isPayment = item.type === 'payment';
                    return (
                      <div key={item.id} className="bg-white rounded-2xl p-3.5 border flex items-center gap-3" style={{ borderColor: '#E4E1D6' }}>
                        <div className="relative w-[42px] h-[42px] rounded-full flex items-center justify-center shrink-0"
                          style={{ background: isPayment ? '#E4F2E7' : '#FBE6E2' }}>
                          <span className={`text-[15px] font-semibold ${isPayment ? 'text-paid' : 'text-owed'}`}>
                            {item.customer_name.charAt(0).toUpperCase()}
                          </span>
                          <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ${isPayment ? 'bg-paid' : 'bg-owed'} flex items-center justify-center border-2`}
                            style={{ borderColor: '#F7F6F1' }}>
                            <span className="material-symbols-outlined text-white text-[9px] fill-1">
                              {isPayment ? 'arrow_downward' : 'arrow_upward'}
                            </span>
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-semibold text-ink truncate">{item.customer_name}</p>
                          <p className="text-[11px] text-ink-faint mt-0.5">{formatActivityDate(item.created_at)}</p>
                        </div>
                        <p className={`text-[14px] font-bold tabular-nums font-display ${isPayment ? 'text-paid' : 'text-owed'}`}>
                          {isPayment ? '+' : '−'}{formatMoney(item.amount)}
                          <span className="text-[10px] font-medium text-ink-faint ml-1">{currencySuffix()}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        <FirstVisitHint pageKey="home" text={t('home.firstVisitHint') || "Ovoz yozish uchun pastdagi mikrofon tugmasini bosing"} />
      </div>

      {/* FAB Mic */}
      <VoiceFab onClick={handleMicPress} recording={voiceStep === 'recording'} />

      {/* FAB Add */}
      <button onClick={() => navigate('/add')} aria-label={t('home.addTransaction')}
        className="fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-teal-700 text-white flex items-center justify-center shadow-elevated active:scale-[0.95] transition-transform">
        <span className="material-symbols-outlined text-[28px] fill-1">add</span>
      </button>
    </div>
  );
}

export default HomePage;
