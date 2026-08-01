function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary/15 border-t-primary rounded-full animate-spin" />
        <p className="text-sm text-text-hint">Yuklanmoqda...</p>
      </div>
    </div>
  );
}

export default LoadingSpinner;
