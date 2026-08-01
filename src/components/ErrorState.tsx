interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

function ErrorState({
  message = "Ma'lumot yuklashda xatolik yuz berdi",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-5 text-center">
      <span className="material-symbols-outlined text-text-hint/40 text-4xl">cloud_off</span>
      <p className="text-[14px] text-text-hint mt-3 leading-relaxed">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 px-6 py-3 bg-primary text-white font-medium text-[14px] rounded-xl shadow-button active:scale-[0.97] transition-transform"
        >
          Qayta urinish
        </button>
      )}
    </div>
  );
}

export default ErrorState;
