import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div
      className="admin-surface-card rounded-xl p-8 text-center flex flex-col items-center justify-center gap-3"
      role="status"
    >
      <div
        className="w-11 h-11 rounded-lg flex items-center justify-center border"
        style={{
          backgroundColor: 'var(--admin-surface)',
          borderColor: 'var(--admin-border)',
          color: 'var(--admin-text-secondary)',
        }}
        aria-hidden="true"
      >
        {icon ?? <Inbox size={20} />}
      </div>
      <div className="max-w-md space-y-1">
        <h3
          className="text-sm font-semibold"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          {title}
        </h3>
        <p
          className="text-sm leading-relaxed"
          style={{ color: 'var(--admin-text-secondary)' }}
        >
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title,
  description,
  actionLabel = 'Retry',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      className="rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
      style={{
        backgroundColor: 'var(--admin-error-bg)',
        borderColor: 'var(--admin-error-border)',
      }}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          size={20}
          className="shrink-0 mt-0.5"
          style={{ color: 'var(--admin-error-text)' }}
          aria-hidden="true"
        />
        <div>
          <h3
            className="text-sm font-semibold"
            style={{ color: 'var(--admin-error-text)' }}
          >
            {title}
          </h3>
          <p
            className="mt-1 text-sm"
            style={{ color: 'var(--admin-text-primary)' }}
          >
            {description}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export interface LoadingStateProps {
  label?: string;
  compact?: boolean;
}

export function LoadingState({
  label = 'Loading administrator workspace…',
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 w-full ${
        compact ? 'py-10' : 'min-h-[60svh] py-16'
      }`}
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={22}
        className="animate-spin"
        style={{ color: 'var(--admin-brand-gold)' }}
        aria-hidden="true"
      />
      <p
        className="text-sm font-medium"
        style={{ color: 'var(--admin-text-secondary)' }}
      >
        {label}
      </p>
    </div>
  );
}
