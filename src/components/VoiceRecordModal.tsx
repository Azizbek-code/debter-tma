import { useState, useRef } from 'react';
import { api, VoiceCandidate } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';

interface VoiceRecordModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 'record' | 'processing' | 'select_customer' | 'result';

function VoiceRecordModal({ open, onClose }: VoiceRecordModalProps) {
  const [step, setStep] = useState<Step>('record');
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState<{
    customer?: string;
    amount?: number;
    type?: string;
    resolution?: string;
    candidates?: VoiceCandidate[];
    matched_customer?: VoiceCandidate;
    action_taken?: boolean;
  } | null>(null);
  const [audioBlobRef, setAudioBlobRef] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    try {
      hapticImpact('heavy');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      chunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlobRef(audioBlob);
        await processAudio(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      hapticNotification('error');
    }
  }

  function stopRecording() {
    hapticImpact('light');
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
      setRecording(false);
      setStep('processing');
    }
  }

  async function processAudio(audioBlob: Blob) {
    try {
      const res = await api.sendVoice(audioBlob);
      if (res.success && res.extracted) {
        setTranscript(res.transcription || res.text || '');

        const extracted = res.extracted;
        setResult({
          customer: extracted.matched_customer?.name || extracted.customer_name,
          amount: extracted.amount,
          type: extracted.type,
          resolution: extracted.resolution,
          candidates: extracted.candidates,
          matched_customer: extracted.matched_customer,
        });

        if (extracted.resolution === 'multiple' && extracted.candidates && extracted.candidates.length > 1) {
          setStep('select_customer');
        } else {
          setStep('result');
        }
        hapticNotification('success');
      } else {
        setTranscript(res.text || res.message || "Xatolik yuz berdi");
        setStep('result');
      }
    } catch {
      setTranscript("Xatolik yuz berdi. Qaytadan urinib ko'ring.");
      setStep('result');
    }
  }

  async function selectCustomer(customer: VoiceCandidate) {
    hapticImpact('medium');
    setResult(prev => prev ? { ...prev, customer: customer.name, matched_customer: customer, resolution: 'exact' } : null);
    setStep('result');

    if (audioBlobRef && result?.amount) {
      try {
        const res = await api.voiceExecute(audioBlobRef, customer.id);
        if (res.action_taken) {
          setResult(prev => prev ? { ...prev, action_taken: true } : null);
          hapticNotification('success');
        }
      } catch { /* handled in result view */ }
    }
  }

  async function createNewCustomer() {
    hapticImpact('medium');
    setResult(prev => prev ? { ...prev, resolution: 'new', matched_customer: undefined } : null);
    setStep('result');
  }

  function switchCustomer() {
    if (result?.candidates && result.candidates.length > 0) {
      setStep('select_customer');
    }
  }

  function handlePress() {
    if (step === 'processing') return;
    if (recording) stopRecording();
    else startRecording();
  }

  async function handleConfirm() {
    if (result?.matched_customer && audioBlobRef && result.amount && !result.action_taken) {
      try {
        await api.voiceExecute(audioBlobRef, result.matched_customer.id);
        hapticNotification('success');
      } catch { /* silent */ }
    }
    resetAndClose();
  }

  function resetAndClose() {
    onClose();
    setStep('record');
    setTranscript('');
    setResult(null);
    setAudioBlobRef(null);
  }

  function handleReset() {
    setStep('record');
    setTranscript('');
    setResult(null);
    setAudioBlobRef(null);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-dark-bg rounded-t-3xl p-6 space-y-5 animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xl text-text-primary dark:text-white">
            Ovozli kiritish
          </h3>
          <button onClick={resetAndClose} className="p-2 text-text-hint rounded-xl hover:bg-surface-card">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Recording Step */}
        {(step === 'record' || step === 'processing') && (
          <div className="flex flex-col items-center py-8">
            <div className="relative">
              {recording && (
                <>
                  <div className="absolute inset-0 w-[120px] h-[120px] -m-3 rounded-full bg-primary/15 animate-pulse-ring" />
                  <div className="absolute inset-0 w-[120px] h-[120px] -m-3 rounded-full bg-primary/8 animate-pulse-ring [animation-delay:0.5s]" />
                </>
              )}
              <button
                onClick={handlePress}
                disabled={step === 'processing'}
                className={`relative z-10 w-24 h-24 rounded-full flex items-center justify-center transition-all active:scale-[0.97] ${
                  recording
                    ? 'bg-error shadow-lg'
                    : step === 'processing'
                    ? 'bg-surface-muted dark:bg-dark-card'
                    : 'bg-primary shadow-button'
                }`}
              >
                {step === 'processing' ? (
                  <span className="material-symbols-outlined text-text-hint text-3xl animate-spin">sync</span>
                ) : recording ? (
                  <span className="material-symbols-outlined text-white text-3xl">stop</span>
                ) : (
                  <span className="material-symbols-outlined text-white text-3xl fill-1">mic</span>
                )}
              </button>
            </div>
            <p className="text-[15px] font-medium text-text-primary dark:text-white mt-5">
              {recording ? "Gapiring... To'xtatish uchun bosing" : step === 'processing' ? "Qayta ishlanmoqda..." : "Bosib gapiring"}
            </p>
            <p className="text-[13px] text-text-hint mt-1">
              Misol: "Anvardan 50 ming so'm qarz yozib qo'y"
            </p>
          </div>
        )}

        {/* Customer Selection Step */}
        {step === 'select_customer' && result?.candidates && (
          <div className="space-y-4">
            <div className="bg-amber-50 dark:bg-amber-900/10 rounded-2xl p-4">
              <p className="text-[15px] font-medium text-amber-800 dark:text-amber-300">
                Qaysi "{result.customer}" ga yozaylik?
              </p>
              <p className="text-[13px] text-amber-600 dark:text-amber-400 mt-1">
                Bir nechta mos mijoz topildi
              </p>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {result.candidates.map((candidate) => (
                <button
                  key={candidate.id}
                  onClick={() => selectCustomer(candidate)}
                  className="w-full flex items-center gap-3 p-4 bg-surface-card dark:bg-dark-card rounded-2xl active:scale-[0.97] transition-transform"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-[15px] font-semibold text-primary">{candidate.name.charAt(0)}</span>
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-medium text-[15px] text-text-primary dark:text-white">{candidate.name}</p>
                    {candidate.phone && (
                      <p className="text-[13px] text-text-hint">{candidate.phone}</p>
                    )}
                  </div>
                  <span className="material-symbols-outlined text-text-hint/50">chevron_right</span>
                </button>
              ))}
            </div>

            <button
              onClick={createNewCustomer}
              className="w-full flex items-center justify-center gap-2 p-4 border border-dashed border-primary/30 rounded-2xl text-primary font-medium text-[15px] active:scale-[0.97] transition-transform"
            >
              <span className="material-symbols-outlined text-lg">person_add</span>
              Yangi "{result.customer}" yaratish
            </button>
          </div>
        )}

        {/* Result Step */}
        {step === 'result' && (
          <div className="space-y-4">
            {transcript && (
              <div className="bg-surface-card dark:bg-dark-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-lg fill-1">verified</span>
                  <span className="text-[12px] font-medium text-primary uppercase tracking-wider">AI natija</span>
                </div>
                <p className="text-[14px] text-text-secondary dark:text-white/70">{transcript}</p>

                {result && (result.customer || result.amount) && (
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/50 dark:border-dark-border/50">
                    {result.customer && (
                      <div>
                        <p className="text-[11px] text-text-hint uppercase">Mijoz</p>
                        <p className="text-[16px] font-semibold text-text-primary dark:text-white mt-0.5">{result.customer}</p>
                      </div>
                    )}
                    {result.amount && (
                      <div>
                        <p className="text-[11px] text-text-hint uppercase">Summa</p>
                        <p className="text-[16px] font-bold text-primary tabular-nums mt-0.5">
                          {new Intl.NumberFormat('uz-UZ').format(result.amount)} UZS
                        </p>
                      </div>
                    )}
                    {result.type && (
                      <div className="col-span-2">
                        <p className="text-[11px] text-text-hint uppercase">Turi</p>
                        <span className={`inline-block px-3 py-1 rounded-full text-[13px] font-medium mt-1 ${
                          result.type === 'payment'
                            ? 'bg-success-bg text-success-text'
                            : 'bg-error-bg text-error-dark'
                        }`}>
                          {result.type === 'payment' ? "To'lov" : 'Qarz'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Switch Customer Button */}
                {result?.matched_customer && result.candidates && result.candidates.length > 1 && (
                  <button
                    onClick={switchCustomer}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-primary text-[13px] font-medium active:scale-[0.97] transition-transform mt-2 bg-primary-50 dark:bg-primary/10"
                  >
                    <span className="material-symbols-outlined text-sm">swap_horiz</span>
                    Mijozni o'zgartirish
                  </button>
                )}

                {result?.action_taken && (
                  <div className="flex items-center gap-2 pt-2 text-success">
                    <span className="material-symbols-outlined text-sm">check_circle</span>
                    <span className="text-[13px] font-medium">Tranzaksiya saqlandi</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={handleReset} className="flex-1 py-3.5 rounded-xl font-medium text-[15px] text-text-secondary bg-surface-card dark:bg-dark-card active:scale-[0.97] transition-transform">
                Qaytadan
              </button>
              <button onClick={handleConfirm} className="flex-1 py-3.5 bg-primary text-white font-medium text-[15px] rounded-xl shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-lg">check</span>
                Tasdiqlash
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default VoiceRecordModal;
