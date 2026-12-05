import { useId, useState, type ReactNode } from 'react';

export interface AdminTooltipProps {
  label: string;
  enabled?: boolean;
  side?: 'right' | 'top' | 'bottom';
  children: ReactNode;
}

export function Tooltip({
  label,
  enabled = true,
  side = 'right',
  children,
}: AdminTooltipProps) {
  const [visible, setVisible] = useState(false);
  const tooltipId = useId();

  if (!enabled) {
    return <>{children}</>;
  }

  const positionClass =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2.5'
      : side === 'top'
        ? 'bottom-full left-1/2 -translate-x-1/2 mb-2'
        : 'top-full left-1/2 -translate-x-1/2 mt-2';

  return (
    <div
      className="relative inline-flex w-full"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      aria-describedby={visible ? tooltipId : undefined}
    >
      {children}
      {visible && (
        <span
          id={tooltipId}
          role="tooltip"
          className={`pointer-events-none absolute z-50 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${positionClass}`}
          style={{
            backgroundColor: 'var(--admin-card)',
            color: 'var(--admin-text-primary)',
            border: '1px solid var(--admin-border)',
            boxShadow: 'var(--admin-shadow-md)',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
