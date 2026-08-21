import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Reminder, Customer } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatDateTime, formatMoneyWithCurrency } from '../lib/format';
import { Button, EmptyState, ErrorBanner, TextArea, Badge, useToast } from '../components/ui';
import { PageSkeleton } from '../components/ui';

function RemindersPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [sending, setSending] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    customer_id: '',
    message: '',
    channel: 'telegram' as 'telegram' | 'sms',
    scheduled_time: '',
  });
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  async function loadData() {
    try {
      setLoading(true);
      const [remData, custData] = await Promise.all([
        api.getReminders().catch(() => null),
        api.getCustomers().catch(() => null),
      ]);
      if (remData) setReminders(remData);
      if (custData) setCustomers(custData);
      setError(!remData && !custData);
    } finally {
      setLoading(false);
    }
  }

  async function handleSend(id: string) {
    setSending(id);
    try {
      await api.sendReminder(id);
      hapticNotification('success');
      toast(t('toast.sent'), 'success');
      await loadData();
    } catch {
      hapticNotification('error');
    } finally {
      setSending(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteReminder(id);
      setReminders(prev => prev.filter(r => r.id !== id));
      hapticNotification('success');
    } catch {
      hapticNotification('error');
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.customer_id || !formData.message) return;

    try {
      const newReminder = await api.createReminder({
        ...formData,
        scheduled_time: formData.scheduled_time || new Date().toISOString(),
      });
      setReminders(prev => [newReminder, ...prev]);
      setShowForm(false);
      setFormData({ customer_id: '', message: '', channel: 'telegram', scheduled_time: '' });
      hapticNotification('success');
      toast(t('toast.saved'), 'success');
    } catch {
      hapticNotification('error');
    }
  }

  async function handleGenerateMessage() {
    const customer = customers.find(c => c.id === formData.customer_id);
    if (!customer) return;
    try {
      setGenerating(true);
      const result = await api.generateReminder({
        customer_name: customer.name,
        amount: customer.total_debt,
      });
      setFormData(prev => ({ ...prev, message: result.text }));
      toast(t('reminders.generated'), 'success');
    } catch (err: any) {
      console.error('generateReminder error:', err);
      hapticNotification('error');
      const msg = err?.message || t('reminders.generateErrorFallback');
      toast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'sent': return 'success';
      case 'failed': return 'error';
      default: return 'warning';
    }
  }

  function getStatusText(status: string) {
    switch (status) {
      case 'sent': return t('reminders.statusSent');
      case 'failed': return t('reminders.statusFailed');
      default: return t('reminders.statusPending');
    }
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {/* FirstVisitHint now rendered in header */}

      {error && (
        <ErrorBanner
          message={t('reminders.loadError')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={t('reminders.retry')}
        />
      )}

      <div className="flex items-center justify-between">
        <h1 className="font-bold text-xl text-text-primary-white">{t('reminders.title')}</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          aria-label={t('reminders.addTooltip')}
          aria-expanded={showForm}
          className="w-11 h-11 rounded-full bg-primary flex items-center justify-center shadow-button active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-white text-xl">
            {showForm ? 'close' : 'add'}
          </span>
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-white-dark-card rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
          <h3 className="font-semibold text-[15px] text-text-primary-white">{t('reminders.newTitle')}</h3>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('reminders.customerLabel')}</label>
            <select
              value={formData.customer_id}
              onChange={(e) => setFormData(prev => ({ ...prev, customer_id: e.target.value }))}
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card-dark-input text-[14px] text-text-primary-white outline-none"
              required
            >
              <option value="">{t('reminders.selectPlaceholder')}</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name} — {formatMoneyWithCurrency(c.total_debt)}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('reminders.messageLabel')}</label>
              {formData.customer_id && (
                <button
                  type="button"
                  onClick={handleGenerateMessage}
                  disabled={generating}
                  aria-busy={generating}
                  className="min-h-[44px] text-[12px] font-medium text-primary disabled:opacity-50"
                >
                  {generating ? t('reminders.aiWriting') : t('reminders.aiWrite')}
                </button>
              )}
            </div>
            <TextArea
              value={formData.message}
              onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
              placeholder={t('reminders.messagePlaceholder')}
              rows={3}
              required
            />
          </div>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">{t('reminders.channelLabel')}</label>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, channel: 'telegram' }))}
                className={`flex-1 min-h-[44px] py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                  formData.channel === 'telegram'
                    ? 'bg-primary text-white'
                    : 'bg-surface-card-dark-input text-text-hint'
                }`}
              >
                Telegram
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, channel: 'sms' }))}
                className={`flex-1 min-h-[44px] py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                  formData.channel === 'sms'
                    ? 'bg-primary text-white'
                    : 'bg-surface-card-dark-input text-text-hint'
                }`}
              >
                SMS
              </button>
            </div>
          </div>

          <Button type="submit" variant="primary" fullWidth>
            {t('reminders.create')}
          </Button>
        </form>
      )}

      {/* Reminders List */}
      {reminders.length === 0 && !showForm ? (
        <EmptyState
          icon="notifications_none"
          title={t('reminders.emptyTitle')}
          description={t('reminders.emptyHint')}
          action={
            <Button variant="primary" leftIcon="add" onClick={() => setShowForm(true)}>
              {t('reminders.firstReminder')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {reminders.map((reminder) => (
            <div key={reminder.id} className="bg-white-dark-card rounded-2xl p-4 shadow-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <p className="font-medium text-[14px] text-text-primary-white">
                    {reminder.customer_name || t('reminders.customer')}
                  </p>
                  <p className="text-[12px] text-text-hint mt-0.5">
                    {formatDateTime(reminder.scheduled_time)}
                  </p>
                </div>
                <Badge tone={getStatusColor(reminder.status)}>
                  {getStatusText(reminder.status)}
                </Badge>
              </div>

              <p className="text-[13px] text-text-secondary-gray-300 mb-3 line-clamp-2">
                {reminder.message}
              </p>

              <div className="flex items-center gap-2">
                <Badge tone={reminder.channel === 'telegram' ? 'primary' : 'neutral'}>
                  {reminder.channel === 'telegram' ? 'Telegram' : 'SMS'}
                </Badge>

                {reminder.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleSend(reminder.id)}
                      disabled={sending === reminder.id}
                      className="ml-auto px-4 py-2.5 bg-primary text-white text-[13px] font-medium rounded-lg active:scale-[0.97] transition-transform disabled:opacity-50 min-h-[44px]"
                    >
                      {sending === reminder.id ? t('reminders.sending') : t('reminders.send')}
                    </button>
                    <button
                      onClick={() => handleDelete(reminder.id)}
                      className="px-3 py-2.5 text-error text-[13px] font-medium rounded-lg active:scale-[0.97] min-h-[44px]"
                    >
                      {t('reminders.delete')}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default RemindersPage;
