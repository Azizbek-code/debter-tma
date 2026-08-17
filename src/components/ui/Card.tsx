import { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padded?: boolean;
}

function Card({ children, interactive = false, padded = true, className = '', ...rest }: CardProps) {
  return (
    <div
      className={`rounded-2xl shadow-card border border-border/50 ${
        padded ? 'p-5' : ''
      } ${interactive ? 'active:scale-[0.98] transition-all hover:shadow-elevated' : ''} ${className}`}
      style={{
        background: 'rgba(30, 41, 59, 0.6)',
        backdropFilter: 'blur(12px)',
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export default Card;
