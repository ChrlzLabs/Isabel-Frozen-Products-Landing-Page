import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface AdminDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  widthClass?: string;
  hideHeader?: boolean;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  side = 'left',
  widthClass = 'w-72 max-w-[86vw]',
  hideHeader = false,
  children,
}: AdminDrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex"
      style={{ backgroundColor: 'var(--admin-overlay)' }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex flex-col h-full outline-none ${widthClass} ${
          side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r'
        }`}
        style={{
          backgroundColor: 'var(--admin-surface)',
          borderColor: 'var(--admin-border)',
          boxShadow: 'var(--admin-shadow-md)',
        }}
      >
        {hideHeader ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <div
            className="flex items-center justify-between gap-3 px-4 h-16 border-b shrink-0"
            style={{ borderColor: 'var(--admin-border)' }}
          >
            <h2
              id={titleId}
              className="text-sm font-semibold truncate"
              style={{ color: 'var(--admin-text-primary)' }}
            >
              {title}
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Close ${title}`}
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </Button>
          </div>
        )}
        <div className="flex-1 min-h-0 flex flex-col">{children}</div>
      </div>
    </div>
  );
}
