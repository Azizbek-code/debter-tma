import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, DashboardData, VoiceCandidate } from '../lib/api';
import { getUserName, hapticNotification, hapticImpact } from '../lib/telegram';
import { cacheDashboard, getCachedDashboard, getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import LoadingSpinner from '../components/LoadingSpinner';

type VoiceStep = 'idle' | 'recording' | 'processing' | 'select_customer' | 'result';

function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  // Voice recording state
  const [voiceStep, setVoiceStep] = useState<VoiceStep>('idle');
  const [transcript, setTranscript] = useState('');
  const [voiceResult, setVoiceResult] = useState<{
    customer?: string;
    amount?: number;
    type?: string;
    resolution?: string;
    candidates?: VoiceCandidate[];
    matched_customer?: VoiceCandidate;
    action_taken?: boolean;
  } | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    loadDashboard();
    checkPending();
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

  function formatMoney(amount: number): string {
    return new Intl.NumberFormat('uz-UZ').format(amount);
  }

  // ===== VOICE RECORDING =====
  function handleMicPress() {
    if (voiceStep === 'processing') return;

    if (voiceStep === 'recording') {
      stopRecording();
    } else {
      startRecording();
    }
  }

  async function startRecording() {
    try {
      hapticImpact('heavy');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      chunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        await processAudio(blob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setVoiceStep('recording');
      setVoiceResult(null);
      setTranscript('');
    } catch {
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
        setVoiceResult({
          customer: extracted.matched_customer?.name || extracted.customer_name,
          amount: extracted.amount,
          type: extracted.type,
          resolution: extracted.resolution,
          candidates: extracted.candidates,
          matched_customer: extracted.matched_customer,
        });

        if (extracted.resolution === 'multiple' && extracted.candidates && extracted.candidates.length > 1) {
          setVoiceStep('select_customer');
        } else {
          setVoiceStep('result');
        }
        hapticNotification('success');
      } else {
        setTranscript(res.transcription || "Ma'lumot aniqlanmadi");
        setVoiceStep('result');
      }
    } catch {
      setTranscript("Xatolik yuz berdi. Qaytadan urinib ko'ring.");
      setVoiceStep('result');
    }
  }

  async function selectCustomer(customer: VoiceCandidate) {
    hapticImpact('medium');
    setVoiceResult(prev => prev ? { ...prev, customer: customer.name, matched_customer: customer, resolution: 'exact' } : null);
    setVoiceStep('result');

    if (audioBlob && voiceResult?.amount) {
      try {
        const res = await api.voiceExecute(audioBlob, customer.id);
        if (res.action_taken) {
          setVoiceResult(prev => prev ? { ...prev, action_taken: true } : null);
          hapticNotification('success');
        }
      } catch { /* silent */ }
    }
  }

  async function handleConfirm() {
    if (voiceResult?.matched_customer && audioBlob && voiceResult.amount && !voiceResult.action_taken) {
      try {
        await api.voiceExecute(audioBlob, voiceResult.matched_customer.id);
        hapticNotification('success');
      } catch { /* silent */ }
    }
    resetVoice();
    loadDashboard();
  }

  function resetVoice() {
    setVoiceStep('idle');
    setTranscript('');
    setVoiceResult(null);
    setAudioBlob(null);
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="px-5 pt-6 pb-28 space-y-6">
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
      <div>
        <p className="text-[15px] text-text-hint">{t('home.greeting', { name: getUserName() })}</p>
        <p className="text-[13px] text-text-hint mt-0.5">{t('home.debtStatus')}</p>
      </div>

      {/* Main Balance Card */}
      <section className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-card">
        <p className="text-[13px] text-text-hint font-medium uppercase tracking-wider mb-2">{t('home.debtStatus')}</p>
        <p className="font-bold text-[36px] text-text-primary dark:text-white leading-tight tabular-nums animate-count-up">
          {dashboard ? formatMoney(dashboard.total_debt) : '0'}
          <span className="text-[15px] text-text-hint font-normal ml-1.5">UZS</span>
        </p>

        <div className="flex gap-8 mt-5 pt-5 border-t border-border/50 dark:border-dark-border/50">
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('home.paid')}</p>
            <p className="font-semibold text-[17px] text-success tabular-nums mt-0.5">
              {dashboard ? formatMoney(dashboard.total_paid) : '0'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-text-hint uppercase tracking-wider">{t('home.customers')}</p>
            <p className="font-semibold text-[17px] text-text-primary dark:text-white tabular-nums mt-0.5">
              {dashboard?.customer_count ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Voice Button — Single Tap Toggle */}
      <section className="flex flex-col items-center py-5">
        <div className="relative">
          {voiceStep === 'recording' && (
            <>
              <div className="absolute inset-0 w-[104px] h-[104px] -m-3 rounded-full bg-error/20 animate-ping" />
              <div className="absolute inset-0 w-[104px] h-[104px] -m-3 rounded-full bg-error/10 animate-pulse" />
            </>
          )}
          {voiceStep === 'idle' && (
            <div className="absolute inset-0 bg-primary/8 rounded-full w-[88px] h-[88px] -m-2 animate-pulse" />
          )}
          <button
            onClick={handleMicPress}
            disabled={voiceStep === 'processing'}
            className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-button active:scale-[0.95] transition-all ${
              voiceStep === 'recording'
                ? 'bg-error scale-110'
                : voiceStep === 'processing'
                ? 'bg-gray-400 dark:bg-gray-600'
                : 'bg-primary'
            }`}
          >
            {voiceStep === 'processing' ? (
              <span className="material-symbols-outlined text-white text-3xl animate-spin">sync</span>
            ) : voiceStep === 'recording' ? (
              <span className="material-symbols-outlined text-white text-3xl">stop</span>
            ) : (
              <span className="material-symbols-outlined text-white text-3xl fill-1">mic</span>
            )}
          </button>
        </div>
        <p className="text-[15px] font-semibold text-text-primary dark:text-white mt-4">
          {voiceStep === 'recording'
            ? "Gapiring... Bosib to'xtating"
            : voiceStep === 'processing'
            ? "Qayta ishlanmoqda..."
            : t('home.voiceInput')}
        </p>
        <p className="text-[13px] text-text-hint mt-0.5">
          {voiceStep === 'idle' && t('home.voiceHint')}
          {voiceStep === 'recording' && "Misol: \"Anvardan 50 ming qarz\""}
        </p>
      </section>

      {/* Voice Result — Inline */}
      {voiceStep === 'select_customer' && voiceResult?.candidates && (
        <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-3 animate-fade-in">
          <div className="bg-amber-50 dark:bg-amber-900/10 rounded-xl p-3">
            <p className="text-[14px] font-medium text-amber-800 dark:text-amber-300">
              Qaysi "{voiceResult.customer}" ga yozaylik?
            </p>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {voiceResult.candidates.map((candidate) => (
              <button
                key={candidate.id}
                onClick={() => selectCustomer(candidate)}
                className="w-full flex items-center gap-3 p-3 bg-surface-card dark:bg-dark-input rounded-xl active:scale-[0.97] transition-transform"
              >
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-[14px] font-semibold text-primary">{candidate.name.charAt(0)}</span>
                </div>
                <div className="text-left flex-1">
                  <p className="font-medium text-[14px] text-text-primary dark:text-white">{candidate.name}</p>
                  {candidate.phone && <p className="text-[12px] text-text-hint">{candidate.phone}</p>}
                </div>
                <span className="material-symbols-outlined text-text-hint/50 text-lg">chevron_right</span>
              </button>
            ))}
          </div>
          <button onClick={resetVoice} className="w-full py-2 text-[13px] text-text-hint font-medium">
            Bekor qilish
          </button>
        </section>
      )}

      {voiceStep === 'result' && (
        <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-4 animate-fade-in">
          {transcript && (
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-primary text-lg mt-0.5 fill-1">verified</span>
              <p className="text-[14px] text-text-secondary dark:text-white/70 leading-relaxed">{transcript}</p>
            </div>
          )}

          {voiceResult && (voiceResult.customer || voiceResult.amount) && (
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/50 dark:border-dark-border/50">
              {voiceResult.customer && (
                <div>
                  <p className="text-[11px] text-text-hint uppercase">Mijoz</p>
                  <p className="text-[16px] font-semibold text-text-primary dark:text-white mt-0.5">{voiceResult.customer}</p>
                </div>
              )}
              {voiceResult.amount && (
                <div>
                  <p className="text-[11px] text-text-hint uppercase">Summa</p>
                  <p className="text-[16px] font-bold text-primary tabular-nums mt-0.5">
                    {formatMoney(voiceResult.amount)} UZS
                  </p>
                </div>
              )}
              {voiceResult.type && (
                <div className="col-span-2">
                  <span className={`inline-block px-3 py-1 rounded-full text-[12px] font-medium ${
                    voiceResult.type === 'payment'
                      ? 'bg-success-bg text-success-text'
                      : 'bg-error-bg text-error-dark'
                  }`}>
                    {voiceResult.type === 'payment' ? "To'lov" : 'Qarz'}
                  </span>
                </div>
              )}
            </div>
          )}

          {voiceResult?.action_taken && (
            <div className="flex items-center gap-2 text-success">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              <span className="text-[13px] font-medium">Saqlandi!</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={resetVoice}
              className="flex-1 py-3 rounded-xl font-medium text-[14px] text-text-secondary bg-surface-card dark:bg-dark-input active:scale-[0.97] transition-transform"
            >
              Bekor qilish
            </button>
            <button
              onClick={handleConfirm}
              className="flex-1 py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-lg">check</span>
              Tasdiqlash
            </button>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate('/add?type=debt')}
          className="flex items-center gap-3 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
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
          className="flex items-center gap-3 p-4 bg-white dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform shadow-card"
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

      {/* Recent Activity */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-[17px] text-text-primary dark:text-white">{t('home.recentActions')}</h2>
          <button onClick={() => navigate('/customers')} className="text-[13px] font-medium text-primary">
            {t('home.viewAll')}
          </button>
        </div>

        <div>
          {dashboard && dashboard.today_transactions === 0 ? (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-8 text-center shadow-card">
              <span className="material-symbols-outlined text-text-hint/50 text-3xl">receipt_long</span>
              <p className="text-[14px] text-text-hint mt-2">{t('home.noActionsToday')}</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-dark-card rounded-2xl p-5 text-center shadow-card">
              <p className="font-bold text-[28px] text-primary tabular-nums animate-count-up">
                {dashboard?.today_transactions ?? 0}
              </p>
              <p className="text-[13px] text-text-hint mt-1">{t('home.todayActions')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
