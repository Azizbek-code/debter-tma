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
  'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none select-none min-h-[44px]';

const variantClasses: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-button',
  secondary: 'bg-surface-card dark:bg-dark-input text-text-secondary dark:text-white',
  ghost: 'bg-transparent text-primary',
  danger: 'bg-error text-white shadow-button',
  success: 'bg-success text-white shadow-button',
  outline: 'border border-border dark:border-dark-border text-text-primary dark:text-white bg-transparent',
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
