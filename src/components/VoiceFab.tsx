interface VoiceFabProps {
  onClick: () => void;
  recording?: boolean;
}

export default function VoiceFab({ onClick, recording }: VoiceFabProps) {
  return (
    <button
      onClick={onClick}
      className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-[64px] h-[64px] rounded-full flex items-center justify-center transition-all active:scale-90 ${
        recording
          ? 'bg-owed animate-mic-glow'
          : 'bg-saffron-500 shadow-fab'
      }`}
      style={{ border: '4px solid #F7F6F1' }}
    >
      {recording && (
        <span className="absolute inset-[-14px] rounded-full border-2 border-saffron-300 opacity-60 animate-pulse-ring" />
      )}
      <span className="material-symbols-outlined text-white text-[28px]">
        {recording ? 'stop' : 'mic'}
      </span>
    </button>
  );
}
