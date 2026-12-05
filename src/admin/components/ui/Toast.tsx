import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useAdmin } from '../../state/AdminContext';
import type { AdminToastItem } from '../../types/admin';

function ToastIcon({ variant }: { variant: AdminToastItem['variant'] }) {
  switch (variant) {
    case 'success':
      return (
        <CheckCircle2
          size={17}
          style={{ color: 'var(--admin-success-text)' }}
          aria-hidden="true"
        />
      );
    case 'warning':
      return (
        <AlertTriangle
          size={17}
          style={{ color: 'var(--admin-warning-text)' }}
          aria-hidden="true"
        />
      );
    case 'error':
      return (
        <XCircle
          size={17}
          style={{ color: 'var(--admin-error-text)' }}
          aria-hidden="true"
        />
      );
    case 'info':
      return (
        <Info
          size={17}
          style={{ color: 'var(--admin-info-text)' }}
          aria-hidden="true"
        />
      );
  }
}

export function ToastViewport() {
  const { toasts, dismissToast } = useAdmin();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Workspace notifications"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-80 max-w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="rounded-xl p-3.5 flex items-start gap-3 border"
          style={{
            backgroundColor: 'var(--admin-surface)',
            borderColor: 'var(--admin-border)',
            boxShadow: 'var(--admin-shadow-md)',
          }}
        >
          <span className="mt-0.5 shrink-0">
            <ToastIcon variant={toast.variant} />
          </span>
          <div className="flex-1 min-w-0">
            <p
              className="text-sm font-medium"
              style={{ color: 'var(--admin-text-primary)' }}
            >
              {toast.title}
            </p>
            {toast.description && (
              <p
                className="mt-0.5 text-xs leading-relaxed"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                {toast.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="p-1 rounded-md cursor-pointer shrink-0 admin-btn-ghost"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
