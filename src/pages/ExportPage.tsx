import { useState } from 'react';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';

function ExportPage() {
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
      setExportSuccess(`${type === 'transactions' ? 'Tranzaksiyalar' : 'Mijozlar'} — ${format.toUpperCase()} fayli yuklab olindi`);
      hapticNotification('success');
    } catch {
      setExportError("Faylni yuklab olishda xatolik yuz berdi. Qaytadan urinib ko'ring.");
      hapticNotification('error');
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="px-5 pt-5 pb-28 space-y-5">
      <h1 className="font-bold text-xl text-text-primary dark:text-white">Eksport</h1>
      <p className="text-[14px] text-text-hint">Ma'lumotlarni yuklab oling</p>

      {exportError && (
        <div className="flex items-start gap-2 bg-error-bg rounded-2xl p-3.5 animate-fade-in">
          <span className="material-symbols-outlined text-error text-lg mt-0.5">error</span>
          <span className="text-[13px] font-medium text-error-dark leading-relaxed">{exportError}</span>
        </div>
      )}

      {exportSuccess && (
        <div className="flex items-start gap-2 bg-success-bg rounded-2xl p-3.5 animate-fade-in">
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
            <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">Tranzaksiyalar</h3>
            <p className="text-[12px] text-text-hint">Barcha qarz va to'lovlar</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleExport('transactions', 'csv')}
            disabled={!!exporting}
            className="flex-1 py-3 bg-surface-card dark:bg-dark-input rounded-xl text-[14px] font-medium text-text-primary dark:text-white active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {exporting === 'transactions-csv' ? '...' : 'CSV'}
          </button>
          <button
            onClick={() => handleExport('transactions', 'xlsx')}
            disabled={!!exporting}
            className="flex-1 py-3 bg-primary text-white rounded-xl text-[14px] font-medium active:scale-[0.97] transition-transform disabled:opacity-50 shadow-button"
          >
            {exporting === 'transactions-xlsx' ? '...' : 'Excel'}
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
            <h3 className="font-semibold text-[15px] text-text-primary dark:text-white">Mijozlar</h3>
            <p className="text-[12px] text-text-hint">Mijozlar ro'yxati</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleExport('customers', 'csv')}
            disabled={!!exporting}
            className="flex-1 py-3 bg-surface-card dark:bg-dark-input rounded-xl text-[14px] font-medium text-text-primary dark:text-white active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {exporting === 'customers-csv' ? '...' : 'CSV'}
          </button>
          <button
            onClick={() => handleExport('customers', 'xlsx')}
            disabled={!!exporting}
            className="flex-1 py-3 bg-success text-white rounded-xl text-[14px] font-medium active:scale-[0.97] transition-transform disabled:opacity-50 shadow-button"
          >
            {exporting === 'customers-xlsx' ? '...' : 'Excel'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default ExportPage;
