import { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'success' | 'error' | 'warning' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  primary: 'bg-primary-100 text-primary-800',
  success: 'bg-success-100 text-success-800',
  error: 'bg-error-100 text-error-800',
  warning: 'bg-warning-100 text-warning-800',
  neutral: 'bg-surface-muted text-text-secondary dark:bg-dark-input dark:text-white',
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
