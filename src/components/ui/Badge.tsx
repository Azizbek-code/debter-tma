import { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'success' | 'error' | 'warning' | 'neutral';

const toneClasses: Record<BadgeTone, string> = {
  primary: 'bg-primary-100 text-primary-700',
  success: 'bg-success-100 text-success-700',
  error: 'bg-error-100 text-error-700',
  warning: 'bg-brand-100 text-brand-700',
  neutral: 'bg-gray-100 text-gray-700 dark:bg-dark-input dark:text-white',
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
