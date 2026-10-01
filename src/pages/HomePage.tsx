import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, DashboardData, VoiceCandidate, VoiceEntry, RecentActivity, Debtor, handleLimitError } from '../lib/api';
import { getUserName, hapticImpact } from '../lib/telegram';
import { cacheDashboard, getCachedDashboard, getPendingTransactions, syncPendingTransactions } from '../lib/offline';
import { PageSkeleton } from '../components/ui';
import ErrorBanner from '../components/ui/ErrorBanner';
import VoiceEntryCarousel from '../components/VoiceEntryCarousel';
import { formatMoney, formatRelativeDay } from '../lib/format';
import { currencySuffix } from '../lib/currency';

type VoiceStep = 'idle' | 'recording' | 'processing' | 'result';

interface PendingEntry {
  id: string;
  customer_query: string;
  matched_customer: VoiceCandidate | null;
  candidates: VoiceCandidate[];
  resolution: string;
  amount: string;
  type: 'debt' | 'payment';
}

interface HomePageProps {
  voiceStep: VoiceStep;
  onMicToggle: () => void;
  voiceResult: any;
  voiceError: string | null;
  onVoiceResultClear: () => void;
}

let entryIdCounter = 0;

function TypewriterText({ text, speed = 30 }: { text: string; speed?: number }) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    setDisplayed('');
    if (!text) return;
    let i = 0;
    const timer = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed]);

  return <span>{displayed}<span className="inline-block w-[2px] h-[1em] bg-primary/60 animate-pulse ml-0.5 align-text-bottom" /></span>;
}

function HomePage({ voiceStep, onMicToggle: _onMicToggle, voiceResult, voiceError: voiceErrorProp, onVoiceResultClear }: HomePageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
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

  const [transcript, setTranscript] = useState('');
  const [pendingEntries, setPendingEntries] = useState<PendingEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const savingRef = useRef(false);

  const buildPendingEntries = useCallback((res: any): PendingEntry[] => {
    const ext = res?.extracted;
    if (!ext) return [];
    const rawEntries: VoiceEntry[] = Array.isArray(ext.entries) && ext.entries.length > 0
      ? ext.entries
      : [{ customer_name: ext.customer_name, amount: ext.amount, type: ext.type, matched_customer: ext.matched_customer, candidates: ext.candidates, resolution: ext.resolution }];

    return rawEntries
      .filter((e) => e?.amount && (e?.customer_name || e?.matched_customer || e?.candidates?.length))
      .map((e) => {
        const isResolved = e.resolution === 'exact' || e.resolution === 'fuzzy';
        return {
          id: `entry_${++entryIdCounter}`,
          customer_query: e.customer_name || e.matched_customer?.name || e.candidates?.[0]?.name || '',
          matched_customer: e.matched_customer && isResolved ? e.matched_customer : null,
          candidates: e.candidates || [],
          resolution: e.resolution || 'not_found',
          amount: e.amount ? String(Math.round(e.amount)) : '',
          type: e.type === 'payment' ? 'payment' : 'debt',
        };
      });
  }, []);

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

  useEffect(() => {
    if (voiceResult?.extracted) {
      setTranscript(voiceResult.transcription || '');
      const newEntries = buildPendingEntries(voiceResult);
      if (newEntries.length > 0) {
        setPendingEntries((prev) => [...prev, ...newEntries]);
      }
    }
  }, [voiceResult, buildPendingEntries]);

  useEffect(() => {
    if (voiceErrorProp) {
      if (voiceErrorProp === 'limit') {
        handleLimitError({ response: { status: 403 } });
        onVoiceResultClear();
      } else {
        setVoiceError(voiceErrorProp);
      }
    }
  }, [voiceErrorProp, onVoiceResultClear]);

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
    } catch (err: any) {
      const cached = await getCachedDashboard();
      if (cached) setDashboard(cached);
      setApiError(err?.message || 'Dashboard yuklanmadi');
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

  function resetVoice() {
    setTranscript('');
    setPendingEntries([]);
    setActiveIndex(0);
    setSaving(false);
    setSaved(false);
    setVoiceError('');
    savingRef.current = false;
    onVoiceResultClear();
  }

  function updateEntry(id: string, patch: Partial<PendingEntry>) {
    setPendingEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }

  function removeEntry(id: string) {
    setPendingEntries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      setActiveIndex((idx) => Math.max(0, Math.min(idx, next.length - 1)));
      return next;
    });
  }

  async function handleConfirm() {
    if (savingRef.current) return;
    if (pendingEntries.length === 0) { setVoiceError(t('home.enterCustomerName')); return; }

    savingRef.current = true;
    setSaving(true);
    setVoiceError('');

    try {
      const entries = pendingEntries
        .map((e) => {
          const amount = parseInt(e.amount, 10);
          const name = e.customer_query.trim();
          return { ...e, amount, name };
        })
        .filter((e) => e.amount > 0 && e.name);

      if (entries.length !== pendingEntries.length) {
        setVoiceError(t('voice.fillAll'));
        setSaving(false);
        savingRef.current = false;
        return;
      }

      const payload = entries.map((e) => ({
        customer_id: e.matched_customer?.id || undefined,
        customer_name: e.name,
        amount: e.amount,
        type: e.type,
        description: transcript || undefined,
      }));

      await api.confirmBatch(payload);
      hapticImpact('heavy');
      setSaved(true);
      loadDashboard();
      loadRecentActivity();
      loadDebtors();
      setTimeout(resetVoice, 1500);
    } catch (err: any) {
      if (handleLimitError(err)) return;
      setVoiceError(err?.response?.data?.error || err?.message || t('toast.error'));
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
      style={{ background: '#F8FAFC' }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {pullDistance > 0 && (
        <div className="flex justify-center py-2" style={{ height: pullDistance }}>
          <span className={`material-symbols-outlined text-primary ${refreshing ? 'animate-spin' : ''}`}>
            {refreshing ? 'sync' : 'refresh'}
          </span>
        </div>
      )}

      <div className="px-5 pt-5 space-y-6 max-w-lg mx-auto">
        {/* ===== GREETING ===== */}
        <div>
          <h1 className="font-display text-[22px] font-bold text-ink leading-tight">
            {t('home.greeting', { name: userName })}
          </h1>
          <p className="text-[13px] text-ink-soft mt-1">
            {t('home.greetingSubtitle') || 'Bugun ham ishlaringiz yurishsin'}
          </p>
        </div>

        {/* ===== STATS GRID (BANK CARD) ===== */}
        {dashboard && (
          <div className="relative overflow-hidden rounded-[24px] text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.3)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-15px_rgba(0,0,0,0.4)] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 group">
            {/* Glossy/Glass effects */}
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-white/10 to-transparent opacity-50 pointer-events-none"></div>
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/30 rounded-full blur-3xl group-hover:bg-primary/40 transition-colors duration-500 pointer-events-none"></div>
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-500/20 rounded-full blur-3xl group-hover:bg-blue-500/30 transition-colors duration-500 pointer-events-none"></div>

            <div className="relative z-10">
              {/* Top: Balance Text */}
              <div className="flex justify-between items-center mb-1">
                <span className="text-[13px] font-medium text-slate-300 uppercase tracking-widest">
                  {t('home.totalBalance') || 'Balance'}
                </span>
                <span className="material-symbols-outlined text-slate-400 opacity-50">account_balance_wallet</span>
              </div>

              {/* Center: Large Balance Amount */}
              <div className="mb-8 mt-1">
                <span className="font-display text-[32px] sm:text-[36px] font-bold tracking-tight">
                  {formatMoney(outstanding)} <span className="text-[16px] text-slate-400 font-medium ml-1">{currencySuffix()}</span>
                </span>
              </div>

              {/* Bottom: Kirim and Chiqim */}
              <div className="flex items-center justify-between pt-4 border-t border-white/10">
                {/* Kirim */}
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[12px] text-emerald-400">arrow_downward</span>
                    </div>
                    <span className="text-[12px] text-slate-400 font-medium">{t('home.customerPayments')}</span>
                  </div>
                  <span className="font-display text-[15px] font-semibold text-emerald-400 tabular-nums">
                    {formatMoney(Math.round(dashboard.total_paid ?? 0))} <span className="text-[10px] opacity-70 ml-0.5">{currencySuffix()}</span>
                  </span>
                </div>

                {/* Divider */}
                <div className="w-[1px] h-8 bg-white/10"></div>

                {/* Chiqim */}
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-[12px] text-slate-400 font-medium">{t('home.debtIssued')}</span>
                    <div className="w-5 h-5 rounded-full bg-rose-500/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[12px] text-rose-400">arrow_upward</span>
                    </div>
                  </div>
                  <span className="font-display text-[15px] font-semibold text-rose-400 tabular-nums">
                    {formatMoney(Math.round(dashboard.total_debt ?? 0))} <span className="text-[10px] opacity-70 ml-0.5">{currencySuffix()}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {dashboard && (
          <section className="bg-white rounded-2xl border border-border px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-[14px] text-ink">{t('finances.ownerCash')}</h2>
                <p className="text-[11px] text-ink-faint mt-0.5">{t('finances.ownerCashHint')}</p>
              </div>
              <button
                onClick={() => navigate('/finances')}
                aria-label={t('finances.open')}
                title={t('finances.open')}
                className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg bg-surface-input text-primary"
              >
                <span className="material-symbols-outlined">arrow_forward</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4">
              <div className="min-w-0">
                <p className="text-[10px] text-ink-faint leading-tight">{t('finances.income')}</p>
                <p className="text-[13px] font-bold text-emerald-700 tabular-nums mt-1 break-words">{formatMoney(dashboard.cash_income ?? 0)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-ink-faint leading-tight">{t('finances.expenses')}</p>
                <p className="text-[13px] font-bold text-rose-700 tabular-nums mt-1 break-words">{formatMoney(dashboard.cash_expenses ?? 0)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-ink-faint leading-tight">{t('finances.balance')}</p>
                <p className="text-[13px] font-bold text-ink tabular-nums mt-1 break-words">{formatMoney(dashboard.cash_balance ?? 0)}</p>
              </div>
            </div>
          </section>
        )}

        {pendingCount > 0 && (
          <div className="flex items-center gap-2 bg-saffron-100 rounded-xl px-4 py-2.5">
            <span className="material-symbols-outlined text-saffron-600 text-base">sync</span>
            <span className="text-[13px] font-medium text-saffron-700">{t('home.pendingSync', { count: pendingCount })}</span>
          </div>
        )}

        {apiError ? (
          <ErrorBanner message={apiError} onRetry={() => setReloadKey((k) => k + 1)} retryLabel={t('common.retry')} />
        ) : (
          <>
            {/* Voice result */}
            {voiceStep === 'result' && (
              <section className="bg-white rounded-2xl p-5 shadow-card space-y-4 animate-fade-in">
                {transcript && (
                  <div className="bg-paper rounded-xl p-4 text-[14px] text-ink-soft" style={{ background: '#F1F5F9' }}>
                    <TypewriterText text={`"${transcript}"`} />
                  </div>
                )}

                {pendingEntries.length === 0 ? (
                  <p className="text-[13px] text-ink-soft text-center py-2">{t('voice.nothing') || 'Hech narsa aniqlanmadi'}</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-primary uppercase tracking-wider">{t('voice.pendingEntries') || 'Tasdiqlanadigan yozuvlar'}</p>
                      <span className="text-[12px] font-semibold text-ink-faint">{pendingEntries.length} ta</span>
                    </div>

                    <VoiceEntryCarousel activeIndex={activeIndex} onIndexChange={setActiveIndex}>
                      {pendingEntries.map((entry) => (
                        <div key={entry.id} className="rounded-xl p-4 bg-primary/10 mr-3">
                          {/* Customer */}
                          <div className="mb-3">
                            <input
                              value={entry.customer_query}
                              onChange={(e) => updateEntry(entry.id, { customer_query: e.target.value, matched_customer: null })}
                              placeholder={t('voice.enterCustomer') || 'Mijoz ismi'}
                              className="w-full px-3 py-2.5 rounded-lg bg-surface-card border border-border text-[14px] font-medium text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                            <div className="flex items-center gap-2 mt-2">
                              <span className="material-symbols-outlined text-[15px] text-ink-faint">person</span>
                              {entry.matched_customer ? (
                                <span className="text-[11px] font-semibold text-paid bg-paid-bg rounded-full px-2 py-0.5">{t('voice.exists') || 'Royxatda bor'}</span>
                              ) : (
                                <span className="text-[11px] font-semibold text-saffron-700 bg-saffron-100 rounded-full px-2 py-0.5">{t('voice.newCustomer') || 'Yangi mijoz'}</span>
                              )}
                            </div>
                          </div>

                          {/* Fuzzy candidates / new customer */}
                          {entry.resolution === 'not_found' && entry.candidates.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-1.5">
                              <span className="text-[11px] font-semibold text-ink-faint mr-1 self-center">{t('voice.similar') || 'O\'xshash:'}</span>
                              {entry.candidates.map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() => updateEntry(entry.id, { matched_customer: c, customer_query: c.name })}
                                  className="px-2.5 py-1 rounded-lg bg-surface-card border border-border text-[12px] font-medium text-ink active:scale-[0.96]"
                                >
                                  {c.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {entry.resolution === 'multiple' && (
                            <div className="mb-3 flex flex-wrap gap-1.5">
                              <span className="text-[11px] font-semibold text-ink-faint mr-1 self-center">{t('voice.whichOne') || 'Qaysi birini tanlaysiz?'}</span>
                              {entry.candidates.map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() => updateEntry(entry.id, { matched_customer: c, customer_query: c.name })}
                                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium border active:scale-[0.96] ${entry.matched_customer?.id === c.id ? 'bg-primary text-white border-primary' : 'bg-surface-card border-border text-ink'}`}
                                >
                                  {c.name}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Amount + type */}
                          <div className="flex gap-2 mb-3">
                            <input
                              value={entry.amount}
                              onChange={(e) => updateEntry(entry.id, { amount: e.target.value.replace(/\D/g, '') })}
                              inputMode="numeric"
                              placeholder={t('voice.amount') || 'Summa'}
                              className="flex-1 px-3 py-2.5 rounded-lg bg-surface-card border border-border text-[14px] font-bold text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40 w-0"
                            />
                            <div className="flex rounded-lg overflow-hidden border border-border">
                              <button
                                onClick={() => updateEntry(entry.id, { type: 'debt' })}
                                className={`px-3 py-2.5 text-[12px] font-semibold ${entry.type === 'debt' ? 'bg-owed text-white' : 'bg-surface-card text-ink-soft'}`}
                              >
                                {t('home.debt') || 'Qarz'}
                              </button>
                              <button
                                onClick={() => updateEntry(entry.id, { type: 'payment' })}
                                className={`px-3 py-2.5 text-[12px] font-semibold ${entry.type === 'payment' ? 'bg-paid text-white' : 'bg-surface-card text-ink-soft'}`}
                              >
                                {t('home.payment') || 'To\'lov'}
                              </button>
                            </div>
                          </div>

                          {/* Delete entry */}
                          <button
                            onClick={() => removeEntry(entry.id)}
                            className="flex items-center gap-1 text-[12px] font-medium text-owed active:opacity-70"
                          >
                            <span className="material-symbols-outlined text-[16px]">close</span>
                            {t('voice.remove') || 'O\'chirish'}
                          </button>
                        </div>
                      ))}
                    </VoiceEntryCarousel>
                  </>
                )}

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
                    style={{ background: '#F1F5F9' }}>
                    {t('common.cancel')}
                  </button>
                  <button onClick={handleConfirm} disabled={saving || pendingEntries.length === 0}
                    className="flex-1 py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-2 disabled:opacity-50">
                    {saving ? <span className="material-symbols-outlined text-lg animate-spin">sync</span>
                      : <span className="material-symbols-outlined text-lg">check</span>}
                    {t('common.confirm')}
                  </button>
                </div>
              </section>
            )}

            {/* Voice error outside result (e.g. limit) */}
            {voiceStep !== 'result' && voiceError && (
              <div className="flex items-start gap-2 bg-owed-bg rounded-xl p-3">
                <span className="material-symbols-outlined text-owed text-base mt-0.5">error</span>
                <span className="text-[13px] font-medium text-owed leading-relaxed">{voiceError}</span>
              </div>
            )}

            {/* ===== QUICK ACTIONS ===== */}
            <section>
              <h2 className="font-display font-bold text-[15px] text-ink mb-3">
                {t('home.quickActions') || 'Tezkor amallar'}
              </h2>
              <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
                <button onClick={() => navigate(`/add-customer?next=${encodeURIComponent('/add?type=debt')}`)}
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
                <button onClick={() => navigate('/insights')}
                  className="flex flex-col items-center gap-2 min-w-[72px] py-3 px-2 bg-white rounded-2xl border border-border active:scale-[0.97] transition-transform">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#CCFBF1' }}>
                    <span className="material-symbols-outlined text-primary text-xl">bar_chart</span>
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
                  <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-primary">
                    {t('home.viewAll') || 'Barchasi'} →
                  </button>
                </div>
                <div className="bg-white rounded-2xl border border-border divide-y divide-border overflow-hidden">
                  {debtors.map((d) => (
                    <div key={d.id}
                      onClick={() => navigate(`/customers/${d.id}`)}
                      className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-input transition-colors cursor-pointer">
                      <div className="w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 font-display font-bold text-[14px]"
                        style={{ background: '#CCFBF1', color: '#0F766E' }}>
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
                <button onClick={() => navigate('/customers')} className="text-[12px] font-semibold text-primary">
                  {t('home.viewAll') || 'Barchasi'} →
                </button>
              </div>

              {filteredRecent.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center border border-border">
                  <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-3 bg-primary/10">
                    <span className="material-symbols-outlined text-primary text-2xl">receipt_long</span>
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

        {/* FirstVisitHint now rendered in header */}
      </div>
    </div>
  );
}

export default HomePage;
