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

  const statBoxes = dashboard
    ? [
        { label: t('home.outstandingDebt'), value: formatMoney(outstanding), color: 'text-owed' },
        { label: t('home.totalDebt'), value: formatMoney(Math.round(dashboard.total_debt ?? 0)), color: 'text-ink' },
        { label: t('home.totalPaid'), value: formatMoney(Math.round(dashboard.total_paid ?? 0)), color: 'text-paid' },
        { label: t('home.todayIncome') || 'Bugungi tushum', value: formatMoney(Math.round(dashboard.today_paid ?? 0)), color: 'text-ink' },
      ]
    : [];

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

      <div className="px-5 pt-5 space-y-6 max-w-lg mx-auto">
        {/* ===== GREETING ===== */}
        <div>
          <h1 className="font-display text-[22px] font-bold text-ink leading-tight">
            {t('home.greeting')} {userName} 👋
          </h1>
          <p className="text-[13px] text-ink-soft mt-1">
            {t('home.greetingSubtitle') || 'Bugun ham ishlaringiz yurishsin'}
          </p>
        </div>

        {/* ===== STATS GRID ===== */}
        {dashboard && (
          <div>
            <p className="text-[12px] font-semibold text-ink-faint uppercase tracking-wider mb-3">
              {t('home.totalBalance') || 'Umumiy balans'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {statBoxes.map((stat) => (
                <div key={stat.label} className="bg-white rounded-2xl p-4 border border-border">
                  <p className="text-[11px] text-ink-faint font-medium">{stat.label}</p>
                  <p className={`font-display text-[20px] font-extrabold mt-1.5 tabular-nums ${stat.color}`}>
                    {stat.value}
                  </p>
                </div>
              ))}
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

            {/* ===== QUICK ACTIONS ===== */}
            <section>
              <h2 className="font-display font-bold text-[15px] text-ink mb-3">
                {t('home.quickActions') || 'Tezkor amallar'}
              </h2>
              <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
                <button onClick={() => navigate('/add?type=debt')}
                  className="flex flex-col items-center gap-2 min-w-[72px] py-3 px-2 bg-white rounded-2xl border border-border active:scale-[0.97] transition-transform">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#FBE6E2' }}>
                    <span className="material-symbols-outlined text-owed text-xl">person_add</span>
                  </div>
                  <span className="text-[11px] font-semibold text-ink text-center leading-tight">{t('home.addCustomer') || 'Yangi mijoz'}</span>
                </button>
                <button onClick={() => navigate('/add?type=debt')}
                  className="flex flex-col items-center gap-2 min-w-[72px] py-3 px-2 bg-white rounded-2xl border border-border active:scale-[0.97] transition-transform">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#FBE6E2' }}>
                    <span className="material-symbols-outlined text-owed text-xl">add</span>
                  </div>
                  <span className="text-[11px] font-semibold text-ink text-center leading-tight">{t('home.addRecord') || 'Yozuv qo\'shish'}</span>
                </button>
                <button onClick={() => navigate('/add?type=payment')}
                  className="flex flex-col items-center gap-2 min-w-[72px] py-3 px-2 bg-white rounded-2xl border border-border active:scale-[0.97] transition-transform">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#E4F2E7' }}>
                    <span className="material-symbols-outlined text-paid text-xl">payments</span>
                  </div>
                  <span className="text-[11px] font-semibold text-ink text-center leading-tight">{t('home.addPayment') || 'To\'lov kiritish'}</span>
                </button>
                <button onClick={() => navigate('/reports')}
                  className="flex flex-col items-center gap-2 min-w-[72px] py-3 px-2 bg-white rounded-2xl border border-border active:scale-[0.97] transition-transform">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#E7F1F0' }}>
                    <span className="material-symbols-outlined text-teal-700 text-xl">bar_chart</span>
                  </div>
                  <span className="text-[11px] font-semibold text-ink text-center leading-tight">{t('home.reports') || 'Hisobotlar'}</span>
                </button>
              </div>
            </section>

            {/* ===== TOP DEBTORS ===== */}
            {debtors.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display font-bold text-[15px] text-ink">
                    {t('home.debtorsTitle') || 'Eng ko\'p qarzdorlar'}
                  </h2>
                  <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-saffron-600">
                    {t('home.viewAll') || 'Barchasi'} →
                  </button>
                </div>
                <div className="bg-white rounded-2xl border border-border divide-y divide-border overflow-hidden">
                  {debtors.map((d) => (
                    <div key={d.id}
                      onClick={() => navigate(`/customers/${d.id}`)}
                      className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-input transition-colors cursor-pointer">
                      <div className="w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 font-display font-bold text-[14px]"
                        style={{ background: '#E7F1F0', color: '#14505E' }}>
                        {d.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-ink truncate">{d.name}</p>
                        {d.phone && (
                          <p className="text-[11px] text-ink-faint mt-0.5 truncate">
                            {d.phone}
                          </p>
                        )}
                      </div>
                      <p className="text-[14px] font-bold text-owed tabular-nums font-display shrink-0">
                        {formatMoney(d.outstanding)} <span className="text-[10px] font-medium text-ink-faint">{currencySuffix()}</span>
                      </p>
                      <button onClick={(e) => { e.stopPropagation(); navigate(`/add?customer=${d.id}&type=payment`); }}
                        className="px-3 py-1.5 rounded-lg bg-paid text-white text-[12px] font-medium active:scale-[0.95] transition-transform shrink-0">
                        {t('home.pay') || 'Tolash'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ===== RECENT ACTIVITY ===== */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-bold text-[15px] text-ink">
                  {t('home.recentTitle') || 'So\'nggi faoliyat'}
                </h2>
                <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-saffron-600">
                  {t('home.viewAll') || 'Barchasi'} →
                </button>
              </div>

              {filteredRecent.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center border border-border">
                  <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3" style={{ background: '#E7F1F0' }}>
                    <span className="material-symbols-outlined text-teal-500 text-2xl">receipt_long</span>
                  </div>
                  <p className="text-[14px] text-ink-soft">{t('home.noRecentActivity')}</p>
                  <p className="text-[12px] text-ink-faint mt-1">{t('home.plusHint')}</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-border divide-y divide-border overflow-hidden">
                  {filteredRecent.map((item) => {
                    const isPayment = item.type === 'payment';
                    return (
                      <div key={item.id} className="flex items-center gap-3 px-4 py-3.5">
                        <div className="relative w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0"
                          style={{ background: isPayment ? '#E4F2E7' : '#FBE6E2' }}>
                          <span className={`text-[14px] font-semibold ${isPayment ? 'text-paid' : 'text-owed'}`}>
                            {item.customer_name.charAt(0).toUpperCase()}
                          </span>
                          <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ${isPayment ? 'bg-paid' : 'bg-owed'} flex items-center justify-center border-2 border-white`}>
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
