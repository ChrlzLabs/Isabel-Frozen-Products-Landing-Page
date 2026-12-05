import type { ReactNode } from 'react';

export type AdminBadgeVariant =
  | 'default'
  | 'brand'
  | 'gold'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'draft'
  | 'disabled'
  | 'archived';

export interface AdminBadgeProps {
  variant?: AdminBadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_STYLES: Record<
  AdminBadgeVariant,
  { backgroundColor: string; borderColor: string; color: string }
> = {
  default: {
    backgroundColor: 'var(--admin-card-hover)',
    borderColor: 'var(--admin-border)',
    color: 'var(--admin-text-secondary)',
  },
  brand: {
    backgroundColor: 'var(--admin-brand-red-soft)',
    borderColor: 'rgba(172, 3, 3, 0.35)',
    color: 'var(--admin-text-primary)',
  },
  gold: {
    backgroundColor: 'var(--admin-brand-gold-soft)',
    borderColor: 'rgba(176, 130, 53, 0.38)',
    color: 'var(--admin-brand-gold-text)',
  },
  success: {
    backgroundColor: 'var(--admin-success-bg)',
    borderColor: 'var(--admin-success-border)',
    color: 'var(--admin-success-text)',
  },
  warning: {
    backgroundColor: 'var(--admin-warning-bg)',
    borderColor: 'var(--admin-warning-border)',
    color: 'var(--admin-warning-text)',
  },
  error: {
    backgroundColor: 'var(--admin-error-bg)',
    borderColor: 'var(--admin-error-border)',
    color: 'var(--admin-error-text)',
  },
  info: {
    backgroundColor: 'var(--admin-info-bg)',
    borderColor: 'var(--admin-info-border)',
    color: 'var(--admin-info-text)',
  },
  draft: {
    backgroundColor: 'var(--admin-draft-bg)',
    borderColor: 'var(--admin-draft-border)',
    color: 'var(--admin-draft-text)',
  },
  disabled: {
    backgroundColor: 'var(--admin-disabled-bg)',
    borderColor: 'var(--admin-disabled-border)',
    color: 'var(--admin-disabled-text)',
  },
  archived: {
    backgroundColor: 'var(--admin-archived-bg)',
    borderColor: 'var(--admin-archived-border)',
    color: 'var(--admin-archived-text)',
  },
};

export function Badge({
  variant = 'default',
  children,
  className = '',
}: AdminBadgeProps) {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${className}`}
      style={{
        backgroundColor: style.backgroundColor,
        borderColor: style.borderColor,
        color: style.color,
      }}
    >
      {children}
    </span>
  );
}
