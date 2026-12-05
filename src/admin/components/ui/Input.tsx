import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface AdminInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, AdminInputProps>(
  function Input(
    {
      label,
      helperText,
      error,
      leftAdornment,
      rightAdornment,
      id,
      className = '',
      ...rest
    },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = `${inputId}-msg`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-medium tracking-wide"
            style={{ color: 'var(--admin-text-primary)' }}
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center w-full">
          {leftAdornment && (
            <span
              className="absolute left-3 inline-flex items-center pointer-events-none"
              style={{ color: 'var(--admin-text-muted)' }}
              aria-hidden="true"
            >
              {leftAdornment}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={`admin-input-field w-full h-11 rounded-lg text-sm ${leftAdornment ? 'pl-10' : 'pl-3.5'} ${rightAdornment ? 'pr-11' : 'pr-3.5'} ${className}`}
            {...rest}
          />
          {rightAdornment && (
            <div className="absolute right-1.5 inline-flex items-center">
              {rightAdornment}
            </div>
          )}
        </div>
        {error ? (
          <p
            id={messageId}
            role="alert"
            className="text-xs font-medium"
            style={{ color: 'var(--admin-error-text)' }}
          >
            {error}
          </p>
        ) : helperText ? (
          <p
            id={messageId}
            className="text-xs"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  },
);
