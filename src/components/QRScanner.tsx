import { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { hapticNotification } from '../lib/telegram';

interface QRScannerProps {
  onResult: (result: string) => void;
  onClose: () => void;
}

function QRScanner({ onResult, onClose }: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<string>('qr-reader-' + Date.now());

  useEffect(() => {
    let mounted = true;

    async function startScanner() {
      try {
        const scanner = new Html5Qrcode(containerRef.current);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (mounted) {
              hapticNotification('success');
              scanner.stop().catch(() => {});
              onResult(decodedText);
            }
          },
          () => {}
        );
      } catch {
        // Camera not available
      }
    }

    startScanner();

    return () => {
      mounted = false;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4">
        <h2 className="text-white text-lg font-headline font-bold">QR Skaner</h2>
        <button onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center active:scale-95">
          <span className="material-symbols-outlined text-white">close</span>
        </button>
      </div>

      {/* Scanner */}
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div id={containerRef.current} className="rounded-2xl overflow-hidden" />
          <p className="text-white/70 text-center text-sm mt-4">
            Mijozning QR kodini kameraga tuting
          </p>
        </div>
      </div>

      {/* Cancel */}
      <div className="p-4 pb-8">
        <button
          onClick={onClose}
          className="w-full py-3.5 bg-white/10 border border-white/20 text-white rounded-2xl text-sm font-bold active:scale-95 transition-all"
        >
          Bekor qilish
        </button>
      </div>
    </div>
  );
}

export default QRScanner;
