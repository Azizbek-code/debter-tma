import { useState, useEffect } from 'react';
import { api, Reminder, Customer } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import LoadingSpinner from '../components/LoadingSpinner';

function RemindersPage() {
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
    } catch {
      hapticNotification('error');
    }
  }

  async function handleGenerateMessage() {
    const customer = customers.find(c => c.id === formData.customer_id);
    if (!customer) return;
    try {
      const result = await api.generateReminder({
        customer_name: customer.name,
        amount: customer.total_debt,
      });
      setFormData(prev => ({ ...prev, message: result.text }));
    } catch {
      hapticNotification('error');
    }
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('uz-UZ', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'sent': return 'bg-success-bg text-success-text';
      case 'failed': return 'bg-error-bg text-error-dark';
      default: return 'bg-warning-bg text-warning-dark';
    }
  }

  function getStatusText(status: string) {
    switch (status) {
      case 'sent': return 'Yuborilgan';
      case 'failed': return 'Xatolik';
      default: return 'Kutilmoqda';
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      {error && (
        <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
          <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
          <span className="text-[13px] font-medium text-error-dark leading-relaxed">
            Ma'lumotlarni yuklashda xatolik yuz berdi
          </span>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="ml-auto shrink-0 text-[13px] font-semibold text-error"
          >
            Qayta urinish
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h1 className="font-bold text-xl text-text-primary dark:text-white">Eslatmalar</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-button active:scale-[0.95] transition-transform"
        >
          <span className="material-symbols-outlined text-white text-xl">
            {showForm ? 'close' : 'add'}
          </span>
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card animate-fade-in">
          <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">Yangi eslatma</h3>

          <div>
            <label className="text-[12px] text-text-hint uppercase tracking-wider">Mijoz</label>
            <select
              value={formData.customer_id}
              onChange={(e) => setFormData(prev => ({ ...prev, customer_id: e.target.value }))}
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none"
              required
            >
              <option value="">Tanlang...</option>
              {customers.map(c => (
                <option key={c.id} value={c.id}>{c.name} — {new Intl.NumberFormat('uz-UZ').format(c.total_debt)} UZS</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[12px] text-text-hint uppercase tracking-wider">Xabar</label>
              {formData.customer_id && (
                <button
                  type="button"
                  onClick={handleGenerateMessage}
                  className="text-[12px] font-medium text-primary"
                >
                  AI bilan yozish
                </button>
              )}
            </div>
            <textarea
              value={formData.message}
              onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
              placeholder="Eslatma matni..."
              rows={3}
              className="w-full mt-1 px-4 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none resize-none"
              required
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-[12px] text-text-hint uppercase tracking-wider">Kanal</label>
              <div className="flex gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, channel: 'telegram' }))}
                  className={`flex-1 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                    formData.channel === 'telegram'
                      ? 'bg-primary text-white'
                      : 'bg-surface-card dark:bg-dark-input text-text-hint'
                  }`}
                >
                  Telegram
                </button>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, channel: 'sms' }))}
                  className={`flex-1 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                    formData.channel === 'sms'
                      ? 'bg-primary text-white'
                      : 'bg-surface-card dark:bg-dark-input text-text-hint'
                  }`}
                >
                  SMS
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-primary text-white font-medium text-[15px] rounded-xl shadow-button active:scale-[0.97] transition-transform"
          >
            Yaratish
          </button>
        </form>
      )}

      {/* Reminders List */}
      {reminders.length === 0 && !showForm ? (
        <div className="bg-white dark:bg-dark-card rounded-2xl p-10 text-center shadow-card">
          <div className="w-16 h-16 rounded-full bg-primary/10 mx-auto flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-primary text-3xl">notifications_none</span>
          </div>
          <p className="text-[16px] font-medium text-text-primary dark:text-white">Eslatmalar yo'q</p>
          <p className="text-[13px] text-text-hint mt-2 max-w-[240px] mx-auto leading-relaxed">
            Mijozlarga qarzdorlik haqida eslatma yuboring — Telegram yoki SMS orqali
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-5 px-6 py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform inline-flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            Birinchi eslatma
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {reminders.map((reminder) => (
            <div key={reminder.id} className="bg-white dark:bg-dark-card rounded-2xl p-4 shadow-card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <p className="font-medium text-[14px] text-text-primary dark:text-white">
                    {reminder.customer_name || 'Mijoz'}
                  </p>
                  <p className="text-[12px] text-text-hint mt-0.5">
                    {formatDate(reminder.scheduled_time)}
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusColor(reminder.status)}`}>
                  {getStatusText(reminder.status)}
                </span>
              </div>

              <p className="text-[13px] text-text-secondary dark:text-gray-300 mb-3 line-clamp-2">
                {reminder.message}
              </p>

              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                  reminder.channel === 'telegram' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-600'
                }`}>
                  {reminder.channel === 'telegram' ? 'Telegram' : 'SMS'}
                </span>

                {reminder.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleSend(reminder.id)}
                      disabled={sending === reminder.id}
                      className="ml-auto px-3 py-1.5 bg-primary text-white text-[12px] font-medium rounded-lg active:scale-[0.97] transition-transform disabled:opacity-50"
                    >
                      {sending === reminder.id ? '...' : 'Yuborish'}
                    </button>
                    <button
                      onClick={() => handleDelete(reminder.id)}
                      className="px-2 py-1.5 text-error text-[12px] font-medium rounded-lg active:scale-[0.97]"
                    >
                      O'chirish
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
