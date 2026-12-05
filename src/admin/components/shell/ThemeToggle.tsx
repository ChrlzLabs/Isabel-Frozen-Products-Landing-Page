import type { MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAdmin } from '../../state/AdminContext';

export interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useAdmin();
  const isDark = theme === 'dark';

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      event.clientX > 0 ? event.clientX : rect.left + rect.width / 2;
    const y =
      event.clientY > 0 ? event.clientY : rect.top + rect.height / 2;
    toggleTheme({ x, y });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      data-testid="admin-theme-toggle"
      className={`inline-flex items-center justify-center gap-2 rounded-lg border cursor-pointer whitespace-nowrap shrink-0 transition-colors admin-btn-secondary ${
        compact ? 'h-9 w-9 p-0' : 'h-9 px-3 text-xs font-medium'
      }`}
    >
      {isDark ? (
        <Sun
          size={16}
          style={{ color: 'var(--admin-brand-gold-text)' }}
          aria-hidden="true"
        />
      ) : (
        <Moon
          size={16}
          style={{ color: 'var(--admin-text-primary)' }}
          aria-hidden="true"
        />
      )}
      {!compact && (
        <span className="hidden sm:inline">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
