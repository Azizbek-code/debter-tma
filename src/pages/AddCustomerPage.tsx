import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatPhoneInput } from '../lib/phone';
import { Button, Input, TextArea, ErrorBanner } from '../components/ui';

function AddCustomerPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next') || '';
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedCustomer, setSavedCustomer] = useState<{ id: string; name: string } | null>(null);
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
      setSavedCustomer({ id: customer.id, name: customer.name });
      // If a next path was provided, navigate there with the created customer prefilled
      if (next) {
        try {
          const url = new URL(next, window.location.origin);
          url.searchParams.set('customer', customer.id);
          navigate(url.pathname + url.search);
          return;
        } catch {
          // ignore and stay on saved screen
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('addCustomer.saveError'));
      hapticNotification('error');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setSavedCustomer(null);
    setForm({ name: '', phone: '', notes: '' });
  }

  if (savedCustomer) {
    return (
      <div className="px-5 pt-5 pb-28">
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6 animate-fade-in">
          <div className="w-20 h-20 rounded-full bg-paid/10 flex items-center justify-center animate-success-pop">
            <span className="material-symbols-outlined text-paid text-[40px]">check_circle</span>
          </div>
          <div className="text-center">
            <h2 className="font-display text-[18px] font-bold text-ink">{t('addCustomer.saved') || 'Saqlandi!'}</h2>
            <p className="text-[14px] text-ink-soft mt-1.5">{savedCustomer.name}</p>
          </div>
          <div className="flex flex-col gap-3 w-full max-w-[280px]">
            <button
              onClick={() => navigate(`/customers/${savedCustomer.id}`)}
              className="w-full py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform"
            >
              {t('addCustomer.goToCustomer') || 'Mijozga o\'tish'}
            </button>
            <button
              onClick={resetForm}
              className="w-full py-3 font-medium text-[14px] text-ink-soft active:scale-[0.97] transition-transform"
              style={{ background: '#F1F5F9', borderRadius: 12 }}
            >
              {t('addCustomer.addAnother') || 'Yana qo\'shish'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-5 pb-28">
      <h1 className="font-bold text-xl text-text-primary mb-6">{t('addCustomer.title')}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white rounded-2xl p-5 space-y-4 shadow-card">
          <Input
            label={`${t('addCustomer.nameLabel')} *`}
            value={form.name}
            onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
            placeholder={t('addCustomer.namePlaceholder')}
            required
            autoFocus
          />

          <Input
            label={t('addCustomer.phoneLabel')}
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => setForm(prev => ({ ...prev, phone: formatPhoneInput(e.target.value) }))}
            placeholder={t('addCustomer.phonePlaceholder')}
          />

          <TextArea
            label={t('addCustomer.notesLabel')}
            value={form.notes}
            onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
            placeholder={t('addCustomer.notesPlaceholder')}
            rows={3}
          />
        </div>

        {error && <ErrorBanner message={error} />}

        <Button
          type="submit"
          variant="primary"
          fullWidth
          size="lg"
          loading={submitting}
          leftIcon="person_add"
          disabled={!form.name.trim()}
        >
          {submitting ? t('addCustomer.saving') : t('addCustomer.submit')}
        </Button>
      </form>
    </div>
  );
}

export default AddCustomerPage;
