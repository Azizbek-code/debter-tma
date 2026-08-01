import { useState, useRef } from 'react';
import { api } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';

interface VoiceButtonProps {
  onResult: (result: string) => void;
}

function VoiceButton({ onResult }: VoiceButtonProps) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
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
        await sendAudio(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      hapticNotification('error');
      onResult("Mikrofonga ruxsat berilmadi.");
    }
  }

  function stopRecording() {
    hapticImpact('light');
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
      setRecording(false);
      setProcessing(true);
    }
  }

  async function sendAudio(audioBlob: Blob) {
    try {
      const result = await api.sendVoice(audioBlob);
      if (result.extracted) {
        const ext = result.extracted;
        const parts: string[] = [];
        if (ext.customer_name) parts.push(ext.customer_name);
        if (ext.amount) parts.push(`${ext.amount} so'm`);
        if (ext.type) parts.push(ext.type === 'payment' ? "to'lov" : 'qarz');
        onResult(parts.length > 0 ? parts.join(' - ') : (result.transcription || "Buyruq qabul qilindi"));
      } else {
        onResult(result.transcription || "Xatolik yuz berdi");
        hapticNotification('error');
      }
    } catch {
      onResult("Server bilan aloqa yo'q.");
      hapticNotification('error');
    } finally {
      setProcessing(false);
    }
  }

  function handlePress() {
    if (processing) return;
    if (recording) stopRecording();
    else startRecording();
  }

  return (
    <div className="relative flex items-center justify-center">
      {recording && (
        <>
          <div className="absolute w-28 h-28 rounded-full bg-primary/20 animate-pulse-ring" />
          <div className="absolute w-32 h-32 rounded-full bg-primary/10 animate-pulse-ring [animation-delay:0.5s]" />
        </>
      )}

      <button
        onClick={handlePress}
        disabled={processing}
        className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center border-4 shadow-xl transition-all active:scale-95 ${
          recording
            ? 'bg-error border-error/50 shadow-error/20'
            : processing
            ? 'bg-text-hint border-border'
            : 'bg-primary border-primary-light shadow-primary/20'
        }`}
      >
        {processing ? (
          <span className="material-symbols-outlined text-white text-3xl animate-spin">sync</span>
        ) : recording ? (
          <span className="material-symbols-outlined text-white text-3xl">stop</span>
        ) : (
          <span className="material-symbols-outlined text-white text-3xl fill-1">mic</span>
        )}
      </button>
    </div>
  );
}

export default VoiceButton;
