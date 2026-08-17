import { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes, ReactNode } from 'react';

const inputBase =
  'w-full bg-white dark:bg-dark-input text-text-primary dark:text-white border border-border dark:border-dark-border outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-400 transition-all';

interface FieldShellProps {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  id?: string;
  children: ReactNode;
}

function FieldShell({ label, required, hint, error, id, children }: FieldShellProps) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
          {label} {required && <span className="text-error">*</span>}
        </label>
      )}
      <div className={label ? 'mt-1.5' : ''}>{children}</div>
      {error ? (
        <p className="text-[12px] font-medium text-error mt-1.5" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-text-hint mt-1.5">{hint}</p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  inputSize?: 'sm' | 'md' | 'lg';
}

const inputSizeClasses = {
  sm: 'h-10 px-3.5 text-[13px] rounded-xl',
  md: 'h-12 px-4 text-[15px] rounded-xl',
  lg: 'h-14 px-5 text-[16px] rounded-2xl',
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, required, hint, error, inputSize = 'md', className = '', id, ...rest },
  ref
) {
  return (
    <FieldShell label={label} required={required} hint={hint} error={error} id={id}>
      <input
        ref={ref}
        id={id}
        aria-invalid={!!error}
        className={`${inputBase} ${inputSizeClasses[inputSize]} ${
          error ? 'ring-2 ring-error/40' : ''
        } ${className}`}
        {...rest}
      />
    </FieldShell>
  );
});

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, required, hint, error, className = '', id, ...rest },
  ref
) {
  return (
    <FieldShell label={label} required={required} hint={hint} error={error} id={id}>
      <textarea
        ref={ref}
        id={id}
        aria-invalid={!!error}
        className={`${inputBase} px-4 py-3 text-[14px] rounded-xl resize-none ${
          error ? 'ring-2 ring-error/40' : ''
        } ${className}`}
        {...rest}
      />
    </FieldShell>
  );
});
