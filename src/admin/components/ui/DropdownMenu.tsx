import { useEffect, useRef, type ReactNode } from 'react';

export interface AdminDropdownMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  align?: 'left' | 'right';
  widthClass?: string;
  ariaLabel: string;
  children: ReactNode;
}

export function DropdownMenu({
  open,
  onOpenChange,
  trigger,
  align = 'right',
  widthClass = 'w-64',
  ariaLabel,
  children,
}: AdminDropdownMenuProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onOpenChange(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onOpenChange(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      {trigger}
      {open && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className={`absolute top-full mt-2 z-50 rounded-xl overflow-hidden ${widthClass} max-w-[calc(100vw-1.5rem)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{
            backgroundColor: 'var(--admin-surface)',
            border: '1px solid var(--admin-border)',
            boxShadow: 'var(--admin-shadow-md)',
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
