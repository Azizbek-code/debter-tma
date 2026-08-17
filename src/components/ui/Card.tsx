import { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padded?: boolean;
}

function Card({ children, interactive = false, padded = true, className = '', ...rest }: CardProps) {
  return (
    <div
      className={`bg-white dark:bg-dark-card rounded-2xl shadow-card ${
        padded ? 'p-5' : ''
      } ${interactive ? 'active:scale-[0.98] transition-all hover:shadow-card-hover' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export default Card;
