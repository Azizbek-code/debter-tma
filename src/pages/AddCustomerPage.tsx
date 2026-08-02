import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatPhoneInput } from '../lib/phone';

function AddCustomerPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    notes: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      const customer = await api.createCustomer({
        name: form.name.trim(),
        phone: form.phone.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      hapticNotification('success');
      navigate(`/customers/${customer.id}`);
    } catch (err: any) {
      setError(err?.message || "Saqlashda xatolik yuz berdi. Qaytadan urinib ko'ring.");
      hapticNotification('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="px-5 pt-5 pb-28">
      <h1 className="font-bold text-xl text-text-primary dark:text-white mb-6">Yangi mijoz</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card">
          <div>
            <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
              Ism <span className="text-error">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Mijoz ismi"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">Telefon</label>
            <input
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm(prev => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
              placeholder="+998 90 123 45 67"
              className="w-full h-12 mt-1 px-4 rounded-xl bg-surface-card dark:bg-dark-input text-[15px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">Izoh</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Qo'shimcha ma'lumot..."
              rows={3}
              className="w-full mt-1 px-4 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-[14px] text-text-primary dark:text-white outline-none resize-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
            <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
            <span className="text-[13px] font-medium text-error-dark leading-relaxed">{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !form.name.trim()}
          className="w-full h-[52px] rounded-2xl font-semibold text-[16px] text-white bg-primary flex items-center justify-center gap-2 active:scale-[0.97] transition-all disabled:opacity-40 shadow-button"
        >
          {submitting ? (
            <>
              <span className="material-symbols-outlined animate-spin text-lg">sync</span>
              Saqlanmoqda...
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-lg">person_add</span>
              Mijoz qo'shish
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default AddCustomerPage;
