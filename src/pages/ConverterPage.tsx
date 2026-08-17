import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { Input, Badge } from '../components/ui';
import { hapticNotification } from '../lib/telegram';
import { formatDate } from '../lib/format';

const CURRENCIES = ['UZS', 'KGS', 'USD'] as const;

function formatResult(value: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(value);
}

function ConverterPage() {
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState<'UZS' | 'KGS' | 'USD'>('UZS');
  const [to, setTo] = useState<'UZS' | 'KGS' | 'USD'>('KGS');
  const [result, setResult] = useState<{ value: number; rate: number; updatedAt: string; source: 'live' | 'fallback' } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const convert = useCallback(async (value: number, fromCode: string, toCode: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.convertCurrency(value, fromCode, toCode);
      setResult({ value: data.result, rate: data.rate, updatedAt: data.updatedAt, source: data.source });
    } catch {
      setError(t('converter.error'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value < 0 || from === to) {
      setResult(null);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => convert(value, from, to), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [amount, from, to, convert]);

  function handleSwap() {
    setFrom(to);
    setTo(from);
    hapticNotification('warning');
  }

  const resultText = result ? formatResult(result.value) : '—';

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      <h1 className="font-bold text-[20px] text-text-primary dark:text-white">{t('converter.title')}</h1>

      <section className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card">
        <div>
          <p className="text-[12px] text-text-hint font-medium mb-1">{t('converter.amount')}</p>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="text-[22px] font-bold tabular-nums"
          />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div>
            <p className="text-[12px] text-text-hint font-medium mb-1">{t('converter.from')}</p>
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value as typeof from)}
              aria-label={t('converter.from')}
              className="w-full min-h-[44px] bg-surface-card dark:bg-dark-input rounded-lg px-3 py-1.5 text-[15px] font-semibold text-text-primary dark:text-white outline-none"
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <button
            onClick={handleSwap}
            aria-label={t('converter.swap')}
            className="w-11 h-11 rounded-full bg-primary/10 dark:bg-primary/20 flex items-center justify-center active:scale-[0.95] transition-transform mt-5"
          >
            <span className="material-symbols-outlined text-primary text-xl">swap_horiz</span>
          </button>

          <div>
            <p className="text-[12px] text-text-hint font-medium mb-1">{t('converter.to')}</p>
            <select
              value={to}
              onChange={(e) => setTo(e.target.value as typeof to)}
              aria-label={t('converter.to')}
              className="w-full min-h-[44px] bg-surface-card dark:bg-dark-input rounded-lg px-3 py-1.5 text-[15px] font-semibold text-text-primary dark:text-white outline-none"
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card">
        <p className="text-[12px] text-text-hint font-medium uppercase tracking-wider">{t('converter.result')}</p>

        {from === to ? (
          <p className="text-[14px] text-text-hint mt-3">{t('converter.empty')}</p>
        ) : loading ? (
          <p className="text-[14px] text-text-hint mt-3 flex items-center gap-2">
            <span className="material-symbols-outlined animate-spin text-lg">sync</span>
            ...
          </p>
        ) : error ? (
          <p className="text-[13px] font-medium text-error mt-3">{error}</p>
        ) : result ? (
          <>
            <p className="font-bold text-[32px] min-[400px]:text-[36px] text-primary tabular-nums leading-tight mt-2 break-words">
              {resultText} <span className="text-[18px] font-semibold">{to}</span>
            </p>
            <p className="text-[13px] text-text-hint mt-1 tabular-nums">
              {t('converter.rate', { from, rate: formatResult(result.rate), to })}
            </p>
            <div className="flex items-center gap-2 mt-4">
              <Badge tone={result.source === 'live' ? 'success' : 'warning'}>
                {result.source === 'live' ? t('converter.live') : t('converter.approximate')}
              </Badge>
              <span className="text-[11px] text-text-hint">{t('converter.updated', { date: formatDate(result.updatedAt) })}</span>
            </div>
          </>
        ) : (
          <p className="text-[14px] text-text-hint mt-3">{t('converter.empty')}</p>
        )}
      </section>
    </div>
  );
}

export default ConverterPage;
