import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, OwnerCashEntry, OwnerCashSummary, OwnerCashType } from '../lib/api';
import { formatMoney } from '../lib/format';
import { currencySuffix } from '../lib/currency';
import { Button, EmptyState, ErrorBanner, Input, TextArea, useToast } from '../components/ui';

function localDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function FinancesPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const [type, setType] = useState<OwnerCashType>('income');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [occurredOn, setOccurredOn] = useState(today);
  const [filterType, setFilterType] = useState<'' | OwnerCashType>('');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [entries, setEntries] = useState<OwnerCashEntry[]>([]);
  const [summary, setSummary] = useState<OwnerCashSummary>({ income: 0, expenses: 0, balance: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const filters = { from: from || undefined, to: to || undefined };
      const [nextEntries, nextSummary] = await Promise.all([
        api.getOwnerCashEntries({ ...filters, type: filterType || undefined, limit: 100 }),
        api.getOwnerCashSummary(filters),
      ]);
      setEntries(nextEntries);
      setSummary(nextSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('finances.loadError'));
    } finally {
      setLoading(false);
    }
  }, [filterType, from, to, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount.replace(/\D/g, ''));
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0 || !category.trim()) return;

    setSubmitting(true);
    try {
      await api.createOwnerCashEntry({
        type,
        amount: parsedAmount,
        category: category.trim(),
        description: description.trim() || undefined,
        occurred_on: occurredOn || undefined,
      });
      setAmount('');
      setCategory('');
      setDescription('');
      toast(t('finances.saved'), 'success');
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : t('finances.saveError'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(entry: OwnerCashEntry) {
    if (!window.confirm(t('finances.confirmDelete'))) return;
    setDeletingId(entry.id);
    try {
      await api.deleteOwnerCashEntry(entry.id);
      toast(t('finances.deleted'), 'success');
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : t('finances.deleteError'), 'error');
    } finally {
      setDeletingId(null);
    }
  }

  const locale = i18n.language === 'ru' ? 'ru-RU' : 'uz-UZ';

  return (
    <main className="min-h-dvh px-5 pt-5 pb-28 bg-surface-bg">
      <div className="max-w-lg mx-auto space-y-6">
        <section aria-label={t('finances.summary')}>
          <div className="grid grid-cols-3 divide-x divide-border border-y border-border py-4">
            <div className="pr-2 min-w-0">
              <p className="text-[11px] text-text-hint leading-tight">{t('finances.income')}</p>
              <p className="mt-1 text-[14px] font-bold text-emerald-600 tabular-nums break-words">{formatMoney(summary.income)}</p>
            </div>
            <div className="px-2 min-w-0">
              <p className="text-[11px] text-text-hint leading-tight">{t('finances.expenses')}</p>
              <p className="mt-1 text-[14px] font-bold text-rose-600 tabular-nums break-words">{formatMoney(summary.expenses)}</p>
            </div>
            <div className="pl-2 min-w-0">
              <p className="text-[11px] text-text-hint leading-tight">{t('finances.balance')}</p>
              <p className={`mt-1 text-[14px] font-bold tabular-nums break-words ${summary.balance < 0 ? 'text-rose-600' : 'text-text-primary'}`}>{formatMoney(summary.balance)}</p>
            </div>
          </div>
          <p className="text-[11px] text-text-hint mt-2">{currencySuffix()}</p>
        </section>

        <form onSubmit={handleSubmit} className="space-y-4 border-b border-border pb-6">
          <div className="grid grid-cols-2 border border-border rounded-xl overflow-hidden" role="group" aria-label={t('finances.entryType')}>
            {(['income', 'expense'] as const).map((entryType) => (
              <button
                key={entryType}
                type="button"
                aria-pressed={type === entryType}
                onClick={() => setType(entryType)}
                className={`min-h-11 flex items-center justify-center gap-2 text-[14px] font-semibold transition-colors ${type === entryType ? (entryType === 'income' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white') : 'bg-white text-text-secondary'}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{entryType === 'income' ? 'south_west' : 'north_east'}</span>
                {t(`finances.${entryType}`)}
              </button>
            ))}
          </div>

          <Input
            id="cash-amount"
            label={t('finances.amount')}
            required
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))}
          />
          <Input
            id="cash-category"
            label={t('finances.category')}
            required
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder={t('finances.categoryPlaceholder')}
            maxLength={80}
          />
          <TextArea
            id="cash-description"
            label={t('finances.description')}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('finances.descriptionPlaceholder')}
            rows={2}
            maxLength={500}
          />
          <Input
            id="cash-date"
            label={t('finances.date')}
            type="date"
            value={occurredOn}
            onChange={(event) => setOccurredOn(event.target.value)}
          />
          <Button fullWidth type="submit" loading={submitting} disabled={!amount || Number(amount) <= 0 || !category.trim()} leftIcon="add">
            {t('finances.addEntry')}
          </Button>
        </form>

        <section>
          <h2 className="font-semibold text-[16px] text-text-primary mb-3">{t('finances.history')}</h2>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <Input id="cash-from" label={t('finances.from')} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            <Input id="cash-to" label={t('finances.to')} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <div className="flex gap-2 mb-4" role="group" aria-label={t('finances.filterType')}>
            {(['', 'income', 'expense'] as const).map((entryType) => (
              <button
                key={entryType || 'all'}
                type="button"
                aria-pressed={filterType === entryType}
                onClick={() => setFilterType(entryType)}
                className={`min-h-9 px-3 rounded-lg text-[12px] font-medium ${filterType === entryType ? 'bg-primary text-white' : 'bg-white border border-border text-text-secondary'}`}
              >
                {entryType ? t(`finances.${entryType}`) : t('finances.all')}
              </button>
            ))}
          </div>

          {error ? (
            <ErrorBanner message={error} onRetry={() => void loadData()} retryLabel={t('common.retry')} />
          ) : loading ? (
            <div className="py-10 text-center text-[13px] text-text-hint" role="status">{t('common.loading')}</div>
          ) : entries.length === 0 ? (
            <EmptyState icon="payments" title={t('finances.emptyTitle')} description={t('finances.emptyHint')} />
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {entries.map((entry) => {
                const isIncome = entry.type === 'income';
                return (
                  <article key={entry.id} className="flex items-center gap-3 py-3.5">
                    <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${isIncome ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      <span className="material-symbols-outlined text-[19px]" aria-hidden="true">{isIncome ? 'south_west' : 'north_east'}</span>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-text-primary truncate">{entry.category}</p>
                      <p className="text-[11px] text-text-hint truncate">
                        {entry.occurred_on ? new Date(`${entry.occurred_on.slice(0, 10)}T00:00:00`).toLocaleDateString(locale) : ''}
                        {entry.description ? ` · ${entry.description}` : ''}
                      </p>
                    </div>
                    <p className={`text-[13px] font-bold tabular-nums shrink-0 ${isIncome ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {isIncome ? '+' : '−'}{formatMoney(entry.amount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleDelete(entry)}
                      disabled={deletingId === entry.id}
                      title={t('common.delete')}
                      aria-label={t('finances.deleteEntry', { category: entry.category })}
                      className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-text-hint hover:bg-error-bg hover:text-error disabled:opacity-40"
                    >
                      <span className={`material-symbols-outlined text-[19px] ${deletingId === entry.id ? 'animate-spin' : ''}`}>{deletingId === entry.id ? 'sync' : 'delete'}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default FinancesPage;