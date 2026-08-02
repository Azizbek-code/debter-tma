import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';

interface ScanResult {
  id: string;
  customerName: string;
  description: string;
  amount: number;
  type?: 'debt' | 'payment';
}

function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ScanResult[] | null>(null);
  const [mode, setMode] = useState<'receipt' | 'ledger'>('receipt');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  async function processImage(file: File) {
    setScanning(true);
    hapticImpact('medium');
    try {
      const result = mode === 'ledger'
        ? await api.scanLedger(file)
        : await api.scanReceipt(file);

      if (result?.entries && result.entries.length > 0) {
        setResults(result.entries.map((entry: any, idx: number) => ({
          id: entry.id || String(idx + 1),
          customerName: entry.customer_name || entry.matched_customer?.name || 'Noma\'lum',
          description: entry.description || '',
          amount: entry.amount || 0,
          type: entry.type || 'debt',
        })));
        hapticNotification('success');
      } else if (result?.items && result.items.length > 0) {
        setResults(result.items.map((item: any, idx: number) => ({
          id: String(idx + 1),
          customerName: item.name || 'Tovar',
          description: result.shop_name || '',
          amount: item.price || item.amount || 0,
          type: 'debt' as const,
        })));
        hapticNotification('success');
      } else if (result?.total_amount) {
        setResults([{
          id: '1',
          customerName: result.shop_name || 'Chek',
          description: result.date || '',
          amount: result.total_amount,
          type: 'debt' as const,
        }]);
        hapticNotification('success');
      } else {
        setResults([]);
        hapticNotification('warning');
      }
    } catch {
      hapticNotification('error');
      setResults([]);
    } finally {
      setScanning(false);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processImage(file);
    }
    e.target.value = '';
  }

  function handleCameraCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processImage(file);
    }
    e.target.value = '';
  }

  async function handleSave() {
    if (!results || results.length === 0) return;
    try {
      const entries = results.map(r => ({
        customer_name: r.customerName,
        amount: r.amount,
        type: (r.type || 'debt') as 'debt' | 'payment',
        description: r.description || undefined,
      }));
      await api.confirmBatch(entries);
      hapticNotification('success');
    } catch {
      hapticNotification('error');
    }
    setResults(null);
    navigate('/customers');
  }

  return (
    <div className="relative min-h-screen bg-black overflow-hidden flex flex-col">
      <div className="absolute inset-0 bg-gradient-to-b from-black/80 to-black/40 z-[1]" />

      {/* Top Header */}
      <header className="relative z-10 flex justify-between items-center h-16 px-4">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white/10 backdrop-blur-xl text-white active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
        <div className="bg-white/10 backdrop-blur-xl px-4 py-2 rounded-full">
          <p className="text-white text-[12px] font-medium">{t('scan.cameraHint')}</p>
        </div>
        <div className="w-10" />
      </header>

      {/* Mode Toggle */}
      <div className="relative z-10 flex justify-center px-6 py-2">
        <div className="flex gap-1 bg-white/10 backdrop-blur-xl rounded-xl p-1">
          <button
            onClick={() => setMode('receipt')}
            className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-all ${
              mode === 'receipt' ? 'bg-white text-black' : 'text-white/70'
            }`}
          >
            Chek / Kvitansiya
          </button>
          <button
            onClick={() => setMode('ledger')}
            className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-all ${
              mode === 'ledger' ? 'bg-white text-black' : 'text-white/70'
            }`}
          >
            Daftar
          </button>
        </div>
      </div>

      {/* Scanner Frame */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xs aspect-[3/4] rounded-2xl border-2 border-primary/40 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-primary rounded-tl-xl" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-primary rounded-tr-xl" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-primary rounded-bl-xl" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-primary rounded-br-xl" />

          {scanning && <div className="scanning-line absolute w-full z-20" />}

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <div className="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center mb-3">
              <span className="material-symbols-outlined text-white/60 text-5xl">
                {mode === 'ledger' ? 'menu_book' : 'receipt_long'}
              </span>
            </div>
            <p className="text-white/60 text-[14px] font-medium">
              {mode === 'ledger' ? 'Daftar rasmi' : 'Chek rasmi'}
            </p>
            <p className="text-white/40 text-[12px] mt-1">
              {mode === 'ledger' ? "Qo'lda yozilgan daftarni suratga oling" : 'Chekni ramkaga joylashtiring'}
            </p>
          </div>
        </div>
      </main>

      {/* Camera Controls */}
      <div className="relative z-10 px-6 pb-12 flex justify-between items-center max-w-md mx-auto w-full">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-14 h-14 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined">image</span>
        </button>
        <input ref={fileInputRef} type="file" onChange={handleFileUpload} accept="image/*" className="hidden" />
        <input ref={cameraInputRef} type="file" onChange={handleCameraCapture} accept="image/*" capture="environment" className="hidden" />

        {/* Shutter */}
        <button
          onClick={() => cameraInputRef.current?.click()}
          disabled={scanning}
          className="w-[72px] h-[72px] rounded-full border-[3px] border-white p-1 active:scale-[0.95] transition-transform"
        >
          <div className="w-full h-full rounded-full bg-primary flex items-center justify-center">
            {scanning ? (
              <span className="material-symbols-outlined text-white text-2xl animate-spin">sync</span>
            ) : (
              <span className="material-symbols-outlined text-white text-2xl fill-1">camera</span>
            )}
          </div>
        </button>

        <div className="w-14 h-14" />
      </div>

      {/* Results Sheet */}
      {results !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-dark-bg rounded-t-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="flex justify-between items-center pb-3">
              <div>
                <h3 className="font-bold text-lg text-text-primary dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary fill-1">verified</span> {t('scan.resultTitle')}
                </h3>
                <p className="text-[12px] text-text-hint mt-0.5">
                  {results.length > 0
                    ? t('scan.debtsFound', { count: results.length })
                    : 'Hech narsa topilmadi. Boshqa rasm bilan urinib ko\'ring.'}
                </p>
              </div>
              <button onClick={() => setResults(null)} className="p-2 rounded-xl text-text-hint hover:bg-surface-card">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {results.length > 0 && (
              <>
                <div className="space-y-2">
                  {results.map((item, idx) => (
                    <div key={item.id || idx} className="p-4 bg-surface-card dark:bg-dark-card rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="font-medium text-[15px] text-text-primary dark:text-white">{item.customerName}</p>
                        <p className="text-[13px] text-text-hint mt-0.5">{item.description}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[17px] text-primary tabular-nums">
                          {new Intl.NumberFormat('uz-UZ').format(item.amount)}
                        </p>
                        <span className={`text-[11px] ${item.type === 'payment' ? 'text-success' : 'text-error'}`}>
                          {item.type === 'payment' ? "To'lov" : 'Qarz'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setResults(null)}
                    className="flex-1 py-3.5 rounded-xl font-medium text-[15px] text-text-secondary bg-surface-card dark:bg-dark-card active:scale-[0.97] transition-transform"
                  >
                    {t('scan.cancel')}
                  </button>
                  <button
                    onClick={handleSave}
                    className="flex-1 py-3.5 bg-primary text-white font-medium text-[15px] rounded-xl shadow-button flex items-center justify-center gap-2 active:scale-[0.97] transition-transform"
                  >
                    <span className="material-symbols-outlined text-lg">save</span>
                    {t('scan.save', { count: results.length })}
                  </button>
                </div>
              </>
            )}

            {results.length === 0 && (
              <div className="text-center py-8">
                <span className="material-symbols-outlined text-text-hint/40 text-5xl">search_off</span>
                <p className="text-[14px] text-text-hint mt-3">Rasmdan ma'lumot topilmadi</p>
                <button
                  onClick={() => setResults(null)}
                  className="mt-4 px-6 py-3 bg-primary text-white font-medium text-[15px] rounded-xl active:scale-[0.97] transition-transform"
                >
                  Qaytadan urinish
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ScanPage;
