import { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'success' | 'error' | 'warning' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  primary: 'bg-primary/15 text-primary',
  success: 'bg-success-bg text-success-text',
  error: 'bg-error-bg text-error-dark',
  warning: 'bg-warning-bg text-warning-dark',
  neutral: 'bg-surface-muted dark:bg-dark-input text-text-hint',
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
