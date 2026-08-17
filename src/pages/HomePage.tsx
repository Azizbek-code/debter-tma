import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, DashboardData, VoiceCandidate, Customer, RecentActivity, Debtor, handleLimitError } from '../lib/api';
import { getUserName, hapticNotification, hapticImpact } from '../lib/telegram';
import { diagnoseMicDenial, getTelegramPlatform, MicIssueReason } from '../lib/microphone';
import { cacheDashboard, getCachedDashboard, getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import { PageSkeleton, FirstVisitHint } from '../components/ui';
import ErrorBanner from '../components/ui/ErrorBanner';
import { useSubscription } from '../lib/subscription';
import { formatMoney, formatRelativeDay } from '../lib/format';
import { currencySuffix } from '../lib/currency';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const touchStartRef = useRef<number | null>(null);

  // Voice recording state
  const [voiceStep, setVoiceStep] = useState<VoiceStep>('idle');
  const [transcript, setTranscript] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Editable voice result
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<VoiceCandidate | null>(null);
  const [newCustomerName, setNewCustomerName] = useState<string | null>(null);
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [amountInput, setAmountInput] = useState('');
  const [typeInput, setTypeInput] = useState<'debt' | 'payment'>('debt');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [micIssue, setMicIssue] = useState<MicIssueReason | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    loadDashboard();
    checkPending();
    loadRecentActivity();
    loadDebtors();
  }, []);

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
      cacheDashboard(data);
    } catch {
      const cached = await getCachedDashboard();
      if (cached) setDashboard(cached);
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
    if (delta > 0) {
      setPullDistance(Math.min(80, delta * 0.5));
    }
  }

  function onTouchEnd() {
    touchStartRef.current = null;
    if (pullDistance >= 55) {
      hapticImpact('light');
      handleRefresh();
    } else {
      setPullDistance(0);
    }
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

    if (voiceStep === 'recording') {
      stopRecording();
    } else {
      startRecording();
    }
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
      setMicIssue(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setVoiceError(t('home.micNotSupported'));
        hapticNotification('error');
        return;
      }
      if (typeof window.MediaRecorder === 'undefined') {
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
        console.error('[mic] getUserMedia failed', {
          name: err instanceof Error ? err.name : err,
          platform: getTelegramPlatform(),
        });
        if (err instanceof DOMException) {
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            const reason = await diagnoseMicDenial(getTelegramPlatform());
            setMicIssue(reason);
            if (reason === 'unsupported_platform') {
              setVoiceError(t('home.micDesktopUnsupported'));
            } else {
              setVoiceError(t('home.micPermissionDenied'));
            }
          } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            setVoiceError(t('home.micNotFound'));
          } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
            setVoiceError(t('home.micBusy'));
          } else if (err.name === 'SecurityError') {
            setVoiceError(t('home.micSecurity'));
          } else {
            setVoiceError(t('home.micError'));
          }
        } else {
          setVoiceError(t('home.micError'));
        }
        hapticNotification('error');
        return;
      }

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        await processAudio(blob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setVoiceStep('recording');
      setTranscript('');
    } catch {
      setVoiceError(t('home.micError'));
      hapticNotification('error');
    }
  }

  function stopRecording() {
    hapticImpact('light');
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
      setVoiceStep('processing');
    }
  }

  async function processAudio(blob: Blob) {
    try {
      const res = await api.sendVoice(blob);
      if (res.extracted) {
        setTranscript(res.transcription || '');
        const extracted = res.extracted;

        setAmountInput(extracted.amount ? String(extracted.amount) : '');
        setTypeInput(extracted.type === 'payment' ? 'payment' : 'debt');
        setSaved(false);
        setSaving(false);

        if (extracted.matched_customer && (extracted.resolution === 'exact' || extracted.resolution === 'fuzzy')) {
          setSelectedCustomer(extracted.matched_customer);
          setNewCustomerName(null);
          setCustomerQuery(extracted.matched_customer.name);
        } else {
          setSelectedCustomer(null);
          setCustomerQuery(extracted.customer_name || '');
          setNewCustomerName(extracted.resolution === 'not_found' ? (extracted.customer_name || null) : null);
        }

        loadCustomerSuggestions();

        setVoiceStep('result');
        hapticNotification('success');
      } else {
        setTranscript(res.transcription || t('home.noDataDetected'));
        setVoiceStep('result');
      }
    } catch {
      setTranscript(t('home.voiceError'));
      setVoiceStep('result');
    }
  }

  async function loadCustomerSuggestions() {
    try {
      const customers = await api.getCustomers();
      setCustomerSuggestions(customers);
    } catch {
      setCustomerSuggestions([]);
    }
  }

  function handleCustomerQueryChange(value: string) {
    setCustomerQuery(value);
    setSelectedCustomer(null);
    setNewCustomerName(value.trim() ? value.trim() : null);
    setVoiceError('');
  }

  function pickCustomer(customer: Customer) {
    setSelectedCustomer({ id: customer.id, name: customer.name, phone: customer.phone });
    setNewCustomerName(null);
    setCustomerQuery(customer.name);
  }

  async function handleConfirm() {
    if (savingRef.current || saved) return;
    const amount = parseFloat(amountInput.replace(/[\s,]+/g, ''));
    if (!amount || amount <= 0) {
      setVoiceError("Summani to'g'ri kiriting");
      return;
    }
    if (!selectedCustomer && !newCustomerName) {
      setVoiceError("Mijozni tanlang yoki yangi mijoz ismini kiriting");
      return;
    }
    // Same over-payment rule as the manual flow: a payment can never exceed
    // the customer's outstanding debt. The backend enforces it too.
    if (typeInput === 'payment' && selectedCustomer) {
      const matched = customerSuggestions.find(c => c.id === selectedCustomer.id);
      const outstanding = matched
        ? Math.max((matched.total_debt ?? 0) - (matched.total_paid ?? 0), 0)
        : 0;
      if (amount > outstanding) {
        hapticNotification('error');
        setVoiceError(t('addTransaction.paymentOverDebt', { max: formatMoney(outstanding) }));
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setVoiceError('');
    try {
      await api.confirmVoice({
        customer_id: selectedCustomer?.id,
        new_customer_name: selectedCustomer ? undefined : (newCustomerName || undefined),
        amount,
        type: typeInput,
        transcription: transcript || undefined,
      });
      hapticNotification('success');
      loadDashboard();
      resetVoice();
    } catch (e: any) {
      if (handleLimitError(e)) return;
      setVoiceError(e?.message || "Saqlashda xatolik yuz berdi");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function resetVoice() {
    setVoiceStep('idle');
    setTranscript('');
    setVoiceError('');
    setCustomerQuery('');
    setSelectedCustomer(null);
    setNewCustomerName(null);
    setAmountInput('');
    setTypeInput('debt');
    setSaved(false);
    setSaving(false);
  }

  if (loading) return <PageSkeleton />;

  return (
    <div
      className="px-5 pt-6 pb-28 space-y-5"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      {(pullDistance > 0 || refreshing) && (
        <div
          className="flex items-center justify-center gap-2 overflow-hidden transition-[height]"
          style={{ height: refreshing ? 44 : pullDistance }}
          aria-hidden="true"
        >
          <span
            className={`material-symbols-outlined text-primary ${refreshing ? 'animate-spin' : ''}`}
            style={{ transform: refreshing ? undefined : `rotate(${pullDistance * 4.5}deg)` }}
          >
            refresh
          </span>
        </div>
      )}

      {/* First-visit hint */}
      <FirstVisitHint pageKey="home" text={t('hints.home')} />

      {/* Pending Sync Banner */}
      {pendingCount > 0 && (
        <div className="bg-error-bg rounded-2xl px-4 py-3 flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-error text-lg">sync_problem</span>
            <span className="text-[13px] font-medium text-error-dark">{t('home.pendingSync', { count: pendingCount })}</span>
          </div>
          {navigator.onLine && (
            <button onClick={checkPending} className="text-[13px] font-semibold text-error">
              {t('home.syncNow')}
            </button>
          )}
        </div>
      )}

      {/* Greeting */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[20px] min-[400px]:text-[22px] font-bold text-text-primary dark:text-white truncate">{t('home.greeting', { name: getUserName() })}</p>
          <p className="text-[14px] text-text-hint mt-0.5">{t('home.debtStatus')}</p>
        </div>
        <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-white text-xl fill-1">person</span>
        </div>
      </div>

      {/* Balance Cards */}
      <section className="grid grid-cols-2 gap-3">
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-4 border border-error/30 dark:border-error/20 shadow-card min-w-0">
          <p className="text-[12px] text-text-hint font-medium">{t('home.owedToYou')}</p>
          <p className="font-bold text-[20px] min-[400px]:text-[24px] min-[480px]:text-[28px] text-error leading-tight tabular-nums tracking-tight mt-1 break-words animate-count-up">
            {dashboard ? formatMoney(dashboard.outstanding_debt ?? dashboard.total_debt - dashboard.total_paid) : '0'}
            <span className="text-[14px] text-text-hint font-normal ml-1">{currencySuffix()}</span>
          </p>
        </div>
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-4 border border-success/30 dark:border-success/20 shadow-card min-w-0">
          <p className="text-[12px] text-text-hint font-medium">{t('home.totalPaid')}</p>
          <p className="font-bold text-[20px] min-[400px]:text-[24px] min-[480px]:text-[28px] text-success leading-tight tabular-nums tracking-tight mt-1 break-words animate-count-up">
            {dashboard ? formatMoney(dashboard.total_paid) : '0'}
            <span className="text-[14px] text-text-hint font-normal ml-1">{currencySuffix()}</span>
          </p>
        </div>
      </section>

      {/* Search */}
      <section className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-[20px] text-text-hint pointer-events-none">search</span>
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') navigate('/customers');
          }}
          placeholder={t('home.searchPlaceholder')}
          className="w-full h-12 pl-11 pr-12 rounded-2xl bg-surface-muted dark:bg-dark-input text-[14px] text-text-primary dark:text-white placeholder:text-text-hint outline-none border border-transparent focus:border-primary/40"
        />
        <button
          onClick={() => navigate('/customers')}
          aria-label={t('home.searchGoToCustomers')}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-primary flex items-center justify-center active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-[18px] text-white">arrow_forward</span>
        </button>
      </section>

      {/* Today's returns + Overdue */}
      <section className="grid grid-cols-2 gap-3">
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-4 shadow-card min-w-0">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('home.paidToday')}</p>
          <p className="font-bold text-[20px] min-[400px]:text-[24px] text-text-primary dark:text-white tabular-nums mt-1 break-words">
            {dashboard?.today_paid ? formatMoney(dashboard.today_paid) : '0'}
          </p>
        </div>
        <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-4 shadow-card min-w-0">
          <p className="text-[10px] text-text-hint uppercase tracking-wider font-medium">{t('home.overdue')}</p>
          <p className={`font-bold text-[20px] min-[400px]:text-[24px] tabular-nums mt-1 break-words ${(dashboard?.overdue_debt ?? 0) > 0 ? 'text-error' : 'text-text-primary dark:text-white'}`}>
            {dashboard?.overdue_debt ? formatMoney(dashboard.overdue_debt) : '0'}
          </p>
        </div>
      </section>

      {/* Monthly Obligations */}
      {dashboard && dashboard.obligation_month_total !== undefined && (
        <button
          onClick={() => navigate('/obligations')}
          className="w-full text-left bg-surface-card dark:bg-dark-card rounded-2xl p-4 shadow-card active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('home.obligationsBlockTitle')}</p>
            <span className="text-[12px] font-medium text-primary flex items-center gap-0.5">
              {t('home.obligationsViewAll')}
              <span className="material-symbols-outlined text-[15px]">chevron_right</span>
            </span>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <p className="font-bold text-[20px] text-text-primary dark:text-white tabular-nums">
                {formatMoney(dashboard.obligation_month_remaining ?? 0)}
              </p>
              <p className="text-[11px] text-text-hint mt-0.5">
                {t('home.obligationsPaid')}: {formatMoney(dashboard.obligation_month_paid ?? 0)}
              </p>
            </div>
            <p className="text-[12px] text-text-hint">
              {(dashboard.obligation_month_total ?? 0) > 0
                ? t('home.obligationsRemaining')
                : t('home.obligationsEmpty')}
            </p>
          </div>
        </button>
      )}

      {/* Voice Button — Single Tap Toggle */}
      <section className="bg-surface-card dark:bg-dark-card rounded-2xl p-5 shadow-card">
        <div className="flex items-center gap-4">
          <div className="relative">
            {!canUse('ai_voice') && (
              <div className="absolute inset-0 bg-gray-300/40 dark:bg-gray-500/20 rounded-full w-[64px] h-[64px] -m-1" />
            )}
            {canUse('ai_voice') && voiceStep === 'recording' && (
              <>
                <div className="absolute inset-0 w-[72px] h-[72px] -m-2 rounded-full bg-error/20 animate-ping" />
                <div className="absolute inset-0 w-[72px] h-[72px] -m-2 rounded-full bg-error/10 animate-pulse" />
              </>
            )}
            {canUse('ai_voice') && voiceStep === 'idle' && (
              <div className="absolute inset-0 bg-primary/10 rounded-full w-[64px] h-[64px] -m-1 animate-pulse" />
            )}
            <button
              onClick={handleMicPress}
              disabled={voiceStep === 'processing'}
              aria-label={t('home.voiceInput')}
              className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center shadow-button active:scale-[0.95] transition-all ${
                !canUse('ai_voice')
                  ? 'bg-gray-300 dark:bg-gray-600'
                  : voiceStep === 'recording'
                  ? 'bg-error scale-110'
                  : voiceStep === 'processing'
                  ? 'bg-gray-400 dark:bg-gray-600'
                  : 'bg-primary'
              }`}
            >
              {voiceStep === 'processing' ? (
                <span className="material-symbols-outlined text-white text-2xl animate-spin">sync</span>
              ) : voiceStep === 'recording' ? (
                <span className="material-symbols-outlined text-white text-2xl">stop</span>
              ) : canUse('ai_voice') ? (
                <span className="material-symbols-outlined text-white text-2xl fill-1">mic</span>
              ) : (
                <span className="material-symbols-outlined text-white text-2xl fill-1">lock</span>
              )}
            </button>
          </div>
          <div className="flex-1">
            <p className="text-[15px] font-semibold text-text-primary dark:text-white">
              {!canUse('ai_voice')
                ? t('lock.title')
                : voiceStep === 'recording'
                ? t('home.recording')
                : voiceStep === 'processing'
                ? t('home.processing')
                : t('home.voiceInput')}
            </p>
            <p className="text-[13px] text-text-hint mt-0.5">
              {!canUse('ai_voice') && t('home.voiceLockedHint')}
              {canUse('ai_voice') && voiceStep === 'idle' && t('home.voiceHint')}
              {canUse('ai_voice') && voiceStep === 'recording' && t('home.recordingHint')}
            </p>
          </div>
        </div>

        {voiceError && voiceStep !== 'result' && (
          <div className="mt-4 space-y-2">
            <ErrorBanner
              message={voiceError}
              onRetry={micIssue !== 'unsupported_platform' ? startRecording : undefined}
              retryLabel={t('common.retry')}
            />
            {micIssue === 'denied' && (
              <p className="text-[12px] text-text-hint leading-relaxed">{t('home.micDeniedHint')}</p>
            )}
          </div>
        )}
      </section>

      {/* Voice Result — Editable Confirmation */}
      {voiceStep === 'result' && (
        <section className="bg-surface-card dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-4 animate-fade-in">
          {transcript && (
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-primary text-lg mt-0.5 fill-1">verified</span>
              <p className="text-[14px] text-text-secondary dark:text-white/70 leading-relaxed">{transcript}</p>
            </div>
          )}

          {/* Customer selector */}
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider mb-1.5">{t('home.customerLabel')}</p>
            <input
              value={customerQuery}
              onChange={(e) => handleCustomerQueryChange(e.target.value)}
              placeholder={t('home.enterNamePlaceholder')}
              className="w-full px-4 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none border border-transparent focus:border-primary/40"
            />
            {!selectedCustomer && customerQuery && (
              <div className="mt-2 space-y-1.5 max-h-44 overflow-y-auto">
                {customerSuggestions
                  .filter((c) => c.name.toLowerCase().includes(customerQuery.toLowerCase()))
                  .slice(0, 6)
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => pickCustomer(c)}
                      className="w-full flex items-center gap-3 p-3 bg-surface-card dark:bg-dark-input rounded-xl active:scale-[0.97] transition-transform"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-[13px] font-semibold text-primary">{c.name.charAt(0)}</span>
                      </div>
                      <div className="text-left flex-1">
                        <p className="font-medium text-[13px] text-text-primary dark:text-white">{c.name}</p>
                        {c.phone && <p className="text-[11px] text-text-hint">{c.phone}</p>}
                      </div>
                    </button>
                  ))}
                {newCustomerName && (
                  <div className="flex items-center gap-3 p-3 bg-primary/10 rounded-xl">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-base">person_add</span>
                    </div>
                    <p className="font-medium text-[13px] text-primary">{t('home.newCustomer', { name: newCustomerName })}</p>
                  </div>
                )}
              </div>
            )}
            {selectedCustomer && (
              <div className="mt-2 flex items-center justify-between p-3 bg-primary/10 rounded-xl">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-primary text-lg">person</span>
                  <p className="text-[14px] font-semibold text-text-primary dark:text-white">{selectedCustomer.name}</p>
                </div>
                <button onClick={() => handleCustomerQueryChange('')} className="text-[12px] text-text-hint">
                  O'zgartirish
                </button>
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider mb-1.5">{t('home.amountLabel')}</p>
            <input
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value.replace(/[^0-9]/g, ''));
                setVoiceError('');
              }}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="0"
              className={`w-full px-4 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-[16px] font-semibold tabular-nums text-text-primary dark:text-white outline-none border ${
                amountInput && parseInt(amountInput, 10) <= 0
                  ? 'border-error/40'
                  : 'border-transparent focus:border-primary/40'
              }`}
            />
            {amountInput && parseInt(amountInput, 10) <= 0 && (
              <p className="text-[12px] font-medium text-error mt-1">{t('home.amountPositive')}</p>
            )}
          </div>

          {/* Type toggle */}
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider mb-1.5">{t('home.typeLabel')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { setTypeInput('debt'); setVoiceError(''); }}
                className={`py-3 rounded-xl font-medium text-[14px] transition-all ${
                  typeInput === 'debt'
                    ? 'bg-error-bg text-error-dark'
                    : 'bg-surface-card dark:bg-dark-input text-text-hint'
                }`}
              >
                {t('home.debt')}
              </button>
              <button
                onClick={() => { setTypeInput('payment'); setVoiceError(''); }}
                className={`py-3 rounded-xl font-medium text-[14px] transition-all ${
                  typeInput === 'payment'
                    ? 'bg-success-bg text-success-text'
                    : 'bg-surface-card dark:bg-dark-input text-text-hint'
                }`}
              >
                {t('home.payment')}
              </button>
            </div>
          </div>

          {voiceError && (
            <div className="flex items-start gap-2 bg-error-bg rounded-xl p-3 animate-fade-in">
              <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
              <span className="text-[13px] font-medium text-error-dark leading-relaxed">{voiceError}</span>
            </div>
          )}

          {saved && (
            <div className="flex items-center gap-2 text-success">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              <span className="text-[13px] font-medium">{t('home.saved')}</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={resetVoice}
              disabled={saving}
              className="flex-1 py-3 rounded-xl font-medium text-[14px] text-text-secondary bg-surface-card dark:bg-dark-input active:scale-[0.97] transition-transform disabled:opacity-50"
            >
              Bekor qilish
            </button>
            <button
              onClick={handleConfirm}
              disabled={saving}
              className="flex-1 py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <span className="material-symbols-outlined text-lg animate-spin">sync</span>
              ) : (
                <span className="material-symbols-outlined text-lg">check</span>
              )}
              Tasdiqlash
            </button>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate('/add?type=debt')}
          className="flex items-center gap-3 p-4 bg-surface-card dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-error-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-error text-xl">add</span>
          </div>
          <div className="text-left">
            <p className="font-medium text-[14px] text-text-primary dark:text-white">{t('home.addDebt')}</p>
            <p className="text-[11px] text-text-hint">{t('home.newDebt')}</p>
          </div>
        </button>

        <button
          onClick={() => navigate('/add?type=payment')}
          className="flex items-center gap-3 p-4 bg-surface-card dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
        >
          <div className="w-10 h-10 rounded-full bg-success-bg flex items-center justify-center">
            <span className="material-symbols-outlined text-success text-xl">payments</span>
          </div>
          <div className="text-left">
            <p className="font-medium text-[14px] text-text-primary dark:text-white">{t('home.payment')}</p>
            <p className="text-[11px] text-text-hint">{t('home.addPayment')}</p>
          </div>
        </button>
      </section>

      {/* Top Debtors — Quick Pay */}
      {debtors.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-[17px] text-text-primary dark:text-white">{t('home.debtorsTitle')}</h2>
            <button onClick={() => navigate('/customers')} className="text-[13px] font-medium text-primary">
              {t('home.viewAll')}
            </button>
          </div>
          <div className="space-y-2.5">
            {debtors.map((d) => (
              <div key={d.id} className="bg-surface-card dark:bg-dark-card rounded-2xl p-3.5 border border-border/30 dark:border-dark-border/30 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-error-bg flex items-center justify-center shrink-0">
                  <span className="text-[15px] font-semibold text-error-dark">
                    {d.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold text-text-primary dark:text-white truncate">{d.name}</p>
                  <p className="text-[12px] text-text-hint mt-0.5">
                    {formatMoney(d.outstanding)}
                    <span className="text-[11px] font-medium ml-1">{currencySuffix()}</span>
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/add?customer=${d.id}&type=payment`)}
                  className="px-4 py-2 rounded-xl bg-success text-white text-[13px] font-medium shadow-button active:scale-[0.95] transition-transform shrink-0"
                >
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
          <h2 className="font-semibold text-[17px] text-text-primary dark:text-white">{t('home.recentTitle')}</h2>
          <button onClick={() => navigate('/customers')} className="text-[13px] font-medium text-primary">
            {t('home.viewAll')}
          </button>
        </div>

        {filteredRecent.length === 0 ? (
          <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-8 text-center shadow-card">
            <div className="w-14 h-14 rounded-full bg-primary/10 mx-auto flex items-center justify-center mb-3">
              <span className="material-symbols-outlined text-primary/60 text-2xl">receipt_long</span>
            </div>
            <p className="text-[14px] text-text-hint">{t('home.noRecentActivity')}</p>
            <p className="text-[12px] text-text-hint/70 mt-1">{t('home.plusHint')}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRecent.map((item) => {
              const isPayment = item.type === 'payment';
              return (
                <div key={item.id} className="bg-surface-card dark:bg-dark-card rounded-2xl p-3.5 border border-border/30 dark:border-dark-border/30">
                  <div className="flex items-center gap-3">
                    <div className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                      isPayment ? 'bg-success-bg' : 'bg-error-bg'
                    }`}>
                      <span className={`text-[15px] font-semibold ${isPayment ? 'text-success-text' : 'text-error-dark'}`}>
                        {item.customer_name.charAt(0).toUpperCase()}
                      </span>
                      <span className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ${isPayment ? 'bg-success' : 'bg-error'} flex items-center justify-center border-2 border-surface-bg dark:border-dark-bg`}>
                        <span className="material-symbols-outlined text-white text-[9px] fill-1">
                          {isPayment ? 'arrow_downward' : 'arrow_upward'}
                        </span>
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[16px] font-semibold text-text-primary dark:text-white truncate">{item.customer_name}</p>
                      <p className="text-[12px] text-text-hint mt-0.5">{formatActivityDate(item.created_at)}</p>
                    </div>
                    <p className={`text-[16px] font-bold tabular-nums ${isPayment ? 'text-success' : 'text-error'}`}>
                      {isPayment ? '+' : '−'} {formatMoney(item.amount)}
                      <span className="text-[11px] font-medium text-text-hint ml-1">{currencySuffix()}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* FAB */}
      <button
        onClick={() => navigate('/add')}
        aria-label={t('home.addTransaction')}
        className="fixed bottom-24 right-5 z-30 w-14 h-14 rounded-full bg-primary text-white flex items-center justify-center shadow-button active:scale-[0.95] transition-transform"
      >
        <span className="material-symbols-outlined text-[28px] fill-1">add</span>
      </button>
    </div>
  );
}

export default HomePage;
