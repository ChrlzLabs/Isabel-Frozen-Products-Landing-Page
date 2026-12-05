import type { ReactNode } from 'react';

export interface AdminPageHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}

export function AdminPageHeader({
  title,
  description,
  meta,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b" style={{ borderColor: 'var(--admin-border)' }}>
      <div className="min-w-0 space-y-1.5">
        {meta && (
          <div
            className="flex flex-wrap items-center gap-2 text-xs font-medium"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            {meta}
          </div>
        )}
        <h1
          className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight text-balance"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          {title}
        </h1>
        {description && (
          <p
            className="text-sm sm:text-[15px] leading-relaxed max-w-3xl"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
