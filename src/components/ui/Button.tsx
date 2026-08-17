import { forwardRef, ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: string;
  rightIcon?: string;
  children?: ReactNode;
}

const baseClasses =
  'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all active:scale-[0.96] disabled:opacity-40 disabled:pointer-events-none select-none min-h-[44px]';

const variantClasses: Record<Variant, string> = {
  primary: 'bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-white shadow-button',
  secondary: 'bg-primary-100 hover:bg-primary-200 text-primary-700 dark:bg-dark-input dark:text-white',
  ghost: 'bg-transparent hover:bg-surface-muted text-text-secondary',
  danger: 'bg-error-500 hover:bg-error-600 text-white shadow-button',
  success: 'bg-success-500 hover:bg-success-600 text-white shadow-button',
  outline: 'border-2 border-brand-500 text-brand-500 hover:bg-brand-50 bg-transparent',
};

const sizeClasses: Record<Size, string> = {
  sm: 'px-3.5 py-2 text-[13px] rounded-lg',
  md: 'px-4 py-2.5 text-[15px]',
  lg: 'px-5 py-3.5 text-[16px] rounded-2xl',
  icon: 'w-11 h-11 p-0 rounded-xl',
};

const iconSize: Record<Size, string> = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-[22px]',
  icon: 'text-xl',
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    children,
    className = '',
    disabled,
    type = 'button',
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          className="material-symbols-outlined animate-spin"
          aria-hidden="true"
          style={{ fontSize: '20px' }}
        >
          sync
        </span>
      ) : leftIcon ? (
        <span className={`material-symbols-outlined ${iconSize[size]}`} aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      {children}
      {!loading && rightIcon && (
        <span className={`material-symbols-outlined ${iconSize[size]}`} aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </button>
  );
});

export default Button;
