import { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: string;
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

function EmptyState({ icon = 'inbox', title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-12 px-5 ${className}`}>
      <div className="w-16 h-16 rounded-full bg-surface-card dark:bg-dark-input flex items-center justify-center mb-4">
        <span className="material-symbols-outlined text-text-hint/50 text-3xl" aria-hidden="true">
          {icon}
        </span>
      </div>
      {title && <p className="text-[15px] font-medium text-text-primary dark:text-white">{title}</p>}
      {description && <p className="text-[13px] text-text-hint mt-1.5 max-w-[260px] leading-relaxed">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export default EmptyState;
