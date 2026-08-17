import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError, handleLimitError } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';
import { formatMoney } from '../lib/format';
import { Button, Modal, Badge, ErrorBanner, useToast, FirstVisitHint } from '../components/ui';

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
  const { toast } = useToast();
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [results, setResults] = useState<ScanResult[] | null>(null);
  const [mode, setMode] = useState<'receipt' | 'ledger'>('receipt');
  const [scanError, setScanError] = useState('');
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  async function processImage(file: File) {
    setScanning(true);
    setScanError('');
    setSaveError('');
    hapticImpact('medium');
    try {
      const result = mode === 'ledger'
        ? await api.scanLedger(file)
        : await api.scanReceipt(file);

      if (result?.entries && result.entries.length > 0) {
        setResults(result.entries.map((entry: any, idx: number) => ({
          id: entry.id || String(idx + 1),
          customerName: entry.customer_name || entry.matched_customer?.name || t('scan.unknownCustomer'),
          description: entry.description || '',
          amount: entry.amount || 0,
          type: entry.type || 'debt',
        })));
        hapticNotification('success');
      } else if (result?.items && result.items.length > 0) {
        setResults(result.items.map((item: any, idx: number) => ({
          id: String(idx + 1),
          customerName: item.name || t('scan.product'),
          description: result.shop_name || '',
          amount: item.price || item.amount || 0,
          type: 'debt' as const,
        })));
        hapticNotification('success');
      } else if (result?.total_amount) {
        setResults([{
          id: '1',
          customerName: result.shop_name || t('scan.receipt'),
          description: result.date || '',
          amount: result.total_amount,
          type: 'debt' as const,
        }]);
        hapticNotification('success');
      } else {
        setResults([]);
        hapticNotification('warning');
      }
    } catch (err) {
      if (handleLimitError(err)) return;
      hapticNotification('error');
      setScanError(err instanceof ApiError ? err.message : t('scan.scanError'));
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

  function closeSheet() {
    setResults(null);
    setScanError('');
    setSaveError('');
  }

  async function handleSave() {
    if (!results || results.length === 0 || saving) return;
    setSaving(true);
    setSaveError('');
    try {
      const entries = results.map(r => ({
        customer_name: r.customerName,
        amount: r.amount,
        type: (r.type || 'debt') as 'debt' | 'payment',
        description: r.description || undefined,
      }));
      await api.confirmBatch(entries);
      hapticNotification('success');
      toast(t('toast.saved'), 'success');
      closeSheet();
      navigate('/customers');
    } catch (err) {
      if (handleLimitError(err)) return;
      hapticNotification('error');
      setSaveError(err instanceof ApiError ? err.message : t('scan.saveError'));
    } finally {
      setSaving(false);
    }
  }

  const disabled = scanning;

  return (
    <div className="relative min-h-dvh bg-black overflow-hidden flex flex-col">
      <div className="absolute inset-0 bg-gradient-to-b from-black/80 to-black/40 z-[1]" />

      {/* Top Header */}
      <header className="relative z-10 flex justify-between items-center h-16 px-4">
        <button
          onClick={() => navigate(-1)}
          aria-label={t('common.close')}
          className="w-11 h-11 flex items-center justify-center rounded-full bg-white/10 backdrop-blur-xl text-white active:scale-[0.97] transition-transform"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
        <div className="bg-white/10 backdrop-blur-xl px-4 py-2 rounded-full">
          <p className="text-white text-[12px] font-medium">{t('scan.cameraHint')}</p>
        </div>
        <div className="w-10" />
      </header>

      {/* First-visit hint */}
      <div className="relative z-10 px-5 pt-1">
        <FirstVisitHint pageKey="scan" text={t('hints.scan')} variant="dark" />
      </div>

      {/* Mode Toggle */}
      <div className="relative z-10 flex justify-center px-6 py-2">
        <div className="flex gap-1.5" role="tablist" aria-label="Scan mode">
          <button
            role="tab"
            aria-selected={mode === 'receipt'}
            onClick={() => setMode('receipt')}
            className={`px-5 py-2.5 rounded-3xl text-[13px] font-medium transition-all min-h-[44px] ${
              mode === 'receipt' ? 'bg-white text-black shadow-lg' : 'bg-transparent text-white/70'
            }`}
          >
            {t('scan.receiptTab')}
          </button>
          <button
            role="tab"
            aria-selected={mode === 'ledger'}
            onClick={() => setMode('ledger')}
            className={`px-5 py-2.5 rounded-3xl text-[13px] font-medium transition-all min-h-[44px] ${
              mode === 'ledger' ? 'bg-white text-black shadow-lg' : 'bg-transparent text-white/70'
            }`}
          >
            {t('scan.ledgerTab')}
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
              {mode === 'ledger' ? t('scan.ledgerImageHint') : t('scan.receiptImageHint')}
            </p>
            <p className="text-white/40 text-[12px] mt-1">
              {mode === 'ledger' ? t('scan.ledgerFrameHint') : t('scan.receiptFrameHint')}
            </p>
          </div>
        </div>
      </main>

      {/* Camera Controls */}
      <div className="relative z-10 px-6 pb-12 flex justify-between items-center max-w-md mx-auto w-full">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          aria-label={t('scan.gallery')}
          className="w-14 h-14 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white active:scale-[0.97] transition-transform disabled:opacity-40"
        >
          <span className="material-symbols-outlined">image</span>
        </button>
        <input ref={fileInputRef} type="file" onChange={handleFileUpload} accept="image/*" className="hidden" />
        <input ref={cameraInputRef} type="file" onChange={handleCameraCapture} accept="image/*" capture="environment" className="hidden" />

        {/* Shutter */}
        <button
          onClick={() => cameraInputRef.current?.click()}
          disabled={disabled}
          aria-label={t('scan.shutter')}
          className="w-[72px] h-[72px] rounded-full border-[3px] border-white p-1 active:scale-[0.95] transition-transform disabled:opacity-40"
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
      <Modal
        open={results !== null || scanError !== ''}
        onClose={closeSheet}
        title={t('scan.resultTitle')}
        closeLabel={t('common.close')}
      >
        {scanError && (
          <ErrorBanner message={scanError} />
        )}

        {results !== null && (
          <>
            <p className="text-[12px] text-text-hint mt-0.5">
              {results.length > 0
                ? t('scan.debtsFound', { count: results.length })
                : t('scan.notFound')}
            </p>

            {results.length > 0 && (
              <>
                <div className="space-y-2 mt-3">
                  {results.map((item, idx) => (
                    <div key={item.id || idx} className="p-4 bg-surface-card dark:bg-dark-card rounded-2xl flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[15px] text-text-primary dark:text-white truncate">{item.customerName}</p>
                        {item.description && (
                          <p className="text-[13px] text-text-hint mt-0.5 truncate">{item.description}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-[17px] text-primary tabular-nums">
                          {formatMoney(item.amount)}
                        </p>
                        <Badge tone={item.type === 'payment' ? 'success' : 'error'}>
                          {item.type === 'payment' ? t('scan.payment') : t('scan.debt')}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {saveError && <ErrorBanner message={saveError} />}

                <div className="flex gap-3 pt-2">
                  <Button variant="secondary" fullWidth onClick={closeSheet}>
                    {t('scan.cancel')}
                  </Button>
                  <Button
                    variant="primary"
                    fullWidth
                    loading={saving}
                    leftIcon="save"
                    onClick={handleSave}
                  >
                    {t('scan.save', { count: results.length })}
                  </Button>
                </div>
              </>
            )}

            {results.length === 0 && (
              <div className="text-center py-8">
                <span className="material-symbols-outlined text-text-hint/40 text-5xl">search_off</span>
                <p className="text-[14px] text-text-hint mt-3">{t('scan.noDataFound')}</p>
                <Button variant="primary" className="mt-4" onClick={closeSheet}>
                  {t('scan.tryAgain')}
                </Button>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}

export default ScanPage;
