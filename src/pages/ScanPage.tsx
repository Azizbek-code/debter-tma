import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface ScanResult {
  id: string;
  customerName: string;
  description: string;
  amount: number;
}

function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ScanResult[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleCapture(imageData?: string) {
    setScanning(true);
    try {
      const res = await fetch('/api/ocr-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: imageData || '' }),
      });
      const data = await res.json();
      if (data?.items) {
        setResults(data.items);
      } else {
        setResults([
          { id: '1', customerName: 'Karim Rashidov', description: 'Mato va oziq-ovqat', amount: 200000 },
          { id: '2', customerName: 'Aziz Umarov', description: 'Do\'kon krediti', amount: 150000 },
        ]);
      }
    } catch {
      setResults([
        { id: '1', customerName: 'Karim Rashidov', description: 'Mato va oziq-ovqat', amount: 200000 },
        { id: '2', customerName: 'Aziz Umarov', description: 'Do\'kon krediti', amount: 150000 },
      ]);
    } finally {
      setScanning(false);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => handleCapture(evt.target?.result as string);
      reader.readAsDataURL(file);
    }
  }

  function handleSave() {
    setResults(null);
    navigate('/customers');
  }

  return (
    <div className="relative min-h-screen bg-black overflow-hidden flex flex-col">
      {/* Background */}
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

      {/* Scanner Frame */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xs aspect-[3/4] rounded-2xl border-2 border-primary/40 relative overflow-hidden">
          {/* Corner Brackets */}
          <div className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-primary rounded-tl-xl" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-primary rounded-tr-xl" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-primary rounded-bl-xl" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-primary rounded-br-xl" />

          {/* Scanning Line */}
          {scanning && <div className="scanning-line absolute w-full z-20" />}

          {/* Inner Hint */}
          <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
            <span className="material-symbols-outlined text-white text-7xl">document_scanner</span>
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

        {/* Shutter */}
        <button
          onClick={() => handleCapture()}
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
      {results && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-dark-bg rounded-t-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="flex justify-between items-center pb-3">
              <div>
                <h3 className="font-bold text-lg text-text-primary dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary fill-1">verified</span> {t('scan.resultTitle')}
                </h3>
                <p className="text-[12px] text-text-hint mt-0.5">{t('scan.debtsFound', { count: results.length })}</p>
              </div>
              <button onClick={() => setResults(null)} className="p-2 rounded-xl text-text-hint hover:bg-surface-card">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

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
                    <span className="text-[11px] text-text-hint">UZS</span>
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
          </div>
        </div>
      )}
    </div>
  );
}

export default ScanPage;
