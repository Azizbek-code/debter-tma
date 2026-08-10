import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Obligation, ObligationSummary } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatMoney } from '../lib/format';
import { Button, EmptyState, ErrorBanner, Badge, useToast, FirstVisitHint } from '../components/ui';
import { PageSkeleton } from '../components/ui';

function ObligationsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [obligations, setObligations] = useState<Obligation[]>([]);
  const [summary, setSummary] = useState<ObligationSummary>({ month_total: 0, month_paid: 0, month_remaining: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    amount: '',
    category: '',
    due_day: '1',
  });

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadData() {
    try {
      setLoading(true);
      const [obData, sumData] = await Promise.all([
        api.getObligations().catch(() => null),
        api.getObligationSummary().catch(() => null),
      ]);
      if (obData) setObligations(obData);
      if (sumData) setSummary(sumData);
      setError(!obData && !sumData);
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingId(null);
    setFormData({ name: '', amount: '', category: '', due_day: '1' });
    setFormError('');
    setShowForm(true);
  }

  function openEdit(obligation: Obligation) {
    setEditingId(obligation.id);
    setFormData({
      name: obligation.name,
      amount: String(obligation.amount),
      category: obligation.category || '',
      due_day: String(obligation.due_day),
    });
    setFormError('');
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setFormData({ name: '', amount: '', category: '', due_day: '1' });
    setFormError('');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseFloat(formData.amount.replace(/[\s,]+/g, ''));
    if (!amount || amount <= 0) {
      setFormError(t('obligations.amountPositive'));
      return;
    }
    const dueDay = Math.min(28, Math.max(1, parseInt(formData.due_day, 10) || 1));
    const payload = {
      name: formData.name.trim(),
      amount,
      category: formData.category.trim() || undefined,
      due_day: dueDay,
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.updateObligation(editingId, payload);
        toast(t('toast.saved'), 'success');
      } else {
        await api.createObligation(payload);
        toast(t('toast.saved'), 'success');
      }
      hapticNotification('success');
      closeForm();
      await loadData();
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : t('toast.error');
      hapticNotification('error');
      setFormError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePay(id: string) {
    setToggling(id);
    try {
      await api.payObligation(id);
      hapticNotification('success');
      await loadData();
    } catch {
      hapticNotification('error');
    } finally {
      setToggling(null);
    }
  }

  async function handleUnpay(id: string) {
    setToggling(id);
    try {
      await api.unpayObligation(id);
      hapticNotification('success');
      await loadData();
    } catch {
      hapticNotification('error');
    } finally {
      setToggling(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteObligation(id);
      setObligations(prev => prev.filter(o => o.id !== id));
      hapticNotification('success');
      await loadData();
    } catch {
      hapticNotification('error');
    }
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      <FirstVisitHint pageKey="obligations" text={t('hints.obligations')} />

      {error && (
        <ErrorBanner
          message={t('obligations.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('obligations.retry')}
        />
      )}

      <div className="flex items-center justify-between">
        <h1 className="font-bold text-xl text-text-primary dark:text-white">{t('obligations.title')}</h1>
        <button
          onClick={openCreate}
          aria-label={t('obligations.addTooltip')}
          aria-expanded={showForm}
          className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shadow-button active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-white text-xl">
            {showForm && !editingId ? 'close' : 'add'}
          </span>
        </button>
      </div>

      {/* Monthly Summary */}
      <section className="bg-white dark:bg-dark-card rounded-3xl p-5 shadow-card">
        <p className="text-[11px] text-text-hint uppercase tracking-wider mb-3">{t('obligations.monthSummary')}</p>
        <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 min-[400px]:gap-3">
          <div>
            <p className="text-[11px] text-text-hint">{t('obligations.monthTotal')}</p>
            <p className="font-bold text-[16px] text-text-primary dark:text-white tabular-nums mt-0.5">
              {formatMoney(summary.month_total)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-text-hint">{t('obligations.monthPaid')}</p>
            <p className="font-bold text-[16px] text-success tabular-nums mt-0.5">
              {formatMoney(summary.month_paid)}
            </p>
          </div>
          <div className="min-[400px]:text-right">
            <p className="text-[11px] text-text-hint">{t('obligations.monthRemaining')}</p>
            <p className={`font-bold text-[16px] tabular-nums mt-0.5 ${summary.month_remaining > 0 ? 'text-error' : 'text-success'}`}>
              {formatMoney(summary.month_remaining)}
            </p>
          </div>
        </div>
      </section>

      {/* Create / Edit Form */}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
          <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">
            {editingId ? t('obligations.editTitle') : t('obligations.newTitle')}
          </h3>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('obligations.nameLabel')}</label>
            <input
              value={formData.name}
              onChange={(e) => {
                setFormData(prev => ({ ...prev, name: e.target.value }));
                setFormError('');
              }}
              placeholder={t('obligations.namePlaceholder')}
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none"
              required
            />
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('obligations.amountLabel')}</label>
            <input
              value={formData.amount}
              onChange={(e) => {
                setFormData(prev => ({ ...prev, amount: e.target.value.replace(/[^0-9]/g, '') }));
                setFormError('');
              }}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="0"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[16px] font-semibold tabular-nums text-text-primary dark:text-white outline-none"
              required
            />
            {formError && (
              <p className="text-[12px] font-medium text-error mt-1">{formError}</p>
            )}
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('obligations.categoryLabel')}</label>
            <input
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
              placeholder={t('obligations.categoryPlaceholder')}
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none"
            />
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('obligations.dueDayLabel')}</label>
            <input
              value={formData.due_day}
              onChange={(e) => setFormData(prev => ({ ...prev, due_day: e.target.value.replace(/[^0-9]/g, '') }))}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="1"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none"
            />
            <p className="text-[11px] text-text-hint mt-1">{t('obligations.dueDayHint')}</p>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="flex-1 py-3 rounded-xl font-medium text-[14px] text-text-secondary bg-surface-card dark:bg-dark-input active:scale-[0.97] transition-transform disabled:opacity-50"
            >
              {t('obligations.cancel')}
            </button>
            <Button type="submit" variant="primary" loading={saving} className="flex-1">
              {editingId ? t('obligations.update') : t('obligations.create')}
            </Button>
          </div>
        </form>
      )}

      {/* List */}
      {obligations.length === 0 && !showForm ? (
        <EmptyState
          icon="account_balance_wallet"
          title={t('obligations.emptyTitle')}
          description={t('obligations.emptyHint')}
          action={
            <Button variant="primary" leftIcon="add" onClick={openCreate}>
              {t('obligations.firstObligation')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {obligations.map((obligation) => (
            <div
              key={obligation.id}
              className={`bg-white dark:bg-dark-card rounded-2xl p-4 shadow-card ${!obligation.active ? 'opacity-50' : ''}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-[14px] text-text-primary dark:text-white truncate">
                      {obligation.name}
                    </p>
                    {!obligation.active && (
                      <Badge tone="neutral">{t('obligations.inactive')}</Badge>
                    )}
                  </div>
                  {obligation.category && (
                    <p className="text-[12px] text-text-hint mt-0.5">{obligation.category}</p>
                  )}
                  <p className="text-[11px] text-text-hint mt-0.5">
                    {t('obligations.dueDay', { day: obligation.due_day })}
                  </p>
                </div>
                <div className="text-right shrink-0 min-w-0">
                  <p className="font-bold text-[15px] text-text-primary dark:text-white tabular-nums">
                    {formatMoney(obligation.amount)}
                  </p>
                  <Badge tone={obligation.paid_this_month ? 'success' : 'warning'}>
                    {obligation.paid_this_month ? t('obligations.paidThisMonth') : t('obligations.notPaidThisMonth')}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-3">
                {obligation.paid_this_month ? (
                  <button
                    onClick={() => handleUnpay(obligation.id)}
                    disabled={toggling === obligation.id}
                    className="px-4 py-2.5 bg-surface-card dark:bg-dark-input text-text-secondary text-[13px] font-medium rounded-lg active:scale-[0.97] transition-transform disabled:opacity-50 min-h-[44px]"
                  >
                    {t('obligations.markUnpaid')}
                  </button>
                ) : (
                  <button
                    onClick={() => handlePay(obligation.id)}
                    disabled={toggling === obligation.id}
                    className="px-4 py-2.5 bg-success text-white text-[13px] font-medium rounded-lg active:scale-[0.97] transition-transform disabled:opacity-50 min-h-[44px]"
                  >
                    {t('obligations.markPaid')}
                  </button>
                )}
                <button
                  onClick={() => openEdit(obligation)}
                  className="px-3 py-2.5 text-primary text-[13px] font-medium rounded-lg active:scale-[0.97] min-h-[44px]"
                >
                  {t('obligations.edit')}
                </button>
                <button
                  onClick={() => api.toggleObligation(obligation.id).then(() => loadData())}
                  className="px-3 py-2.5 text-text-hint text-[13px] font-medium rounded-lg active:scale-[0.97] min-h-[44px]"
                >
                  {obligation.active ? t('obligations.disable') : t('obligations.enable')}
                </button>
                <button
                  onClick={() => handleDelete(obligation.id)}
                  className="ml-auto px-3 py-2.5 text-error text-[13px] font-medium rounded-lg active:scale-[0.97] min-h-[44px]"
                >
                  {t('obligations.delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ObligationsPage;
