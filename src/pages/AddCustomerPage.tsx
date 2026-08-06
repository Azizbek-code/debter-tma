import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { formatPhoneInput } from '../lib/phone';
import { Button, Input, TextArea, ErrorBanner, FirstVisitHint } from '../components/ui';

function AddCustomerPage() {
  const { t } = useTranslation();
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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('addCustomer.saveError'));
      hapticNotification('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="px-5 pt-5 pb-28">
      <FirstVisitHint pageKey="addCustomer" text={t('hints.addCustomer')} className="mb-5" />

      <h1 className="font-bold text-xl text-text-primary dark:text-white mb-6">{t('addCustomer.title')}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white dark:bg-dark-card rounded-2xl p-5 space-y-4 shadow-card">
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
