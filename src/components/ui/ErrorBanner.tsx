import { ReactNode } from 'react';

export interface ErrorBannerProps {
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  dense?: boolean;
}

function ErrorBanner({ message, onRetry, retryLabel = 'Retry', className = '', dense = false }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 bg-error-bg rounded-2xl p-3.5 animate-fade-in ${
        dense ? 'px-3 py-2.5 rounded-xl' : ''
      } ${className}`}
    >
      <span className="material-symbols-outlined text-error text-lg mt-0.5 shrink-0" aria-hidden="true">
        error
      </span>
      <span className="text-[13px] font-medium text-error-dark leading-relaxed flex-1">{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="shrink-0 text-[13px] font-semibold text-error"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export default ErrorBanner;
