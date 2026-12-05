import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface AdminSelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options: readonly SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, AdminSelectProps>(
  function Select(
    { label, helperText, error, options, id, className = '', ...rest },
    ref,
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const messageId = `${selectId}-msg`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="text-xs font-medium tracking-wide"
            style={{ color: 'var(--admin-text-primary)' }}
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center w-full">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={`admin-input-field appearance-none w-full h-11 rounded-lg pl-3.5 pr-9 text-sm cursor-pointer ${className}`}
            {...rest}
          >
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className="absolute right-3 pointer-events-none"
            style={{ color: 'var(--admin-text-muted)' }}
            aria-hidden="true"
          />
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
