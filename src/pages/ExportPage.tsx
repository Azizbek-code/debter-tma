import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';
import { ErrorBanner } from '../components/ui';

function ExportPage() {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');

  async function handleExport(type: 'transactions' | 'customers', format: 'csv' | 'xlsx') {
    const key = `${type}-${format}`;
    setExporting(key);
    setExportError('');
    setExportSuccess('');
    try {
      const blob = type === 'transactions'
        ? await api.exportTransactions(format)
        : await api.exportCustomers(format);

      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setExportSuccess(t('export.success', {
        type: type === 'transactions' ? t('export.transactions') : t('export.customers'),
        format: format.toUpperCase(),
      }));
      hapticNotification('success');
    } catch {
      setExportError(t('export.error'));
      hapticNotification('error');
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      <h1 className="font-bold text-xl text-text-primary dark:text-white">{t('export.title')}</h1>
      <p className="text-[14px] text-text-hint">{t('export.subtitle')}</p>

      {exportError && <ErrorBanner message={exportError} />}

      {exportSuccess && (
        <div className="flex items-start gap-2.5 bg-success-bg rounded-2xl p-3.5 animate-fade-in" role="status">
          <span className="material-symbols-outlined text-success text-lg mt-0.5">check_circle</span>
          <span className="text-[13px] font-medium text-success-text leading-relaxed">{exportSuccess}</span>
        </div>
      )}

      {/* Transactions Export */}
      <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-xl">receipt_long</span>
          </div>
          <div>
            <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">{t('export.transactions')}</h3>
            <p className="text-[12px] text-text-hint">{t('export.transactionsHint')}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleExport('transactions', 'csv')}
            disabled={!!exporting}
            className="flex-1 min-h-[44px] py-3 bg-surface-card dark:bg-dark-input rounded-xl text-[14px] font-medium text-text-primary dark:text-white active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {exporting === 'transactions-csv' ? t('export.exporting') : 'CSV'}
          </button>
          <button
            onClick={() => handleExport('transactions', 'xlsx')}
            disabled={!!exporting}
            className="flex-1 min-h-[44px] py-3 bg-primary text-white rounded-xl text-[14px] font-medium active:scale-[0.97] transition-transform disabled:opacity-50 shadow-button"
          >
            {exporting === 'transactions-xlsx' ? t('export.exporting') : 'Excel'}
          </button>
        </div>
      </section>

      {/* Customers Export */}
      <section className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-success text-xl">people</span>
          </div>
          <div>
            <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">{t('export.customers')}</h3>
            <p className="text-[12px] text-text-hint">{t('export.customersHint')}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleExport('customers', 'csv')}
            disabled={!!exporting}
            className="flex-1 min-h-[44px] py-3 bg-surface-card dark:bg-dark-input rounded-xl text-[14px] font-medium text-text-primary dark:text-white active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {exporting === 'customers-csv' ? t('export.exporting') : 'CSV'}
          </button>
          <button
            onClick={() => handleExport('customers', 'xlsx')}
            disabled={!!exporting}
            className="flex-1 min-h-[44px] py-3 bg-success text-white rounded-xl text-[14px] font-medium active:scale-[0.97] transition-transform disabled:opacity-50 shadow-button"
          >
            {exporting === 'customers-xlsx' ? t('export.exporting') : 'Excel'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default ExportPage;
