import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft, X } from 'lucide-react';
import { searchAdminNavigation } from '../../navigation/registry';
import { useRouter } from '../../../router/RouterContext';
import { AdminIcon } from '../ui/AdminIcon';

export function NavigationSearch() {
  const { navigate, location } = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const results = useMemo(() => searchAdminNavigation(query), [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const handleSelect = (path: string) => {
    setOpen(false);
    setQuery('');
    navigate(path);
    inputRef.current?.blur();
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xs sm:max-w-sm">
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 pointer-events-none"
          style={{ color: 'var(--admin-text-muted)' }}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search administrator modules"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && results[activeIndex]
              ? `${listboxId}-opt-${results[activeIndex].id}`
              : undefined
          }
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              setOpen(false);
              setQuery('');
              inputRef.current?.blur();
              return;
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((prev) =>
                results.length === 0 ? 0 : (prev + 1) % results.length,
              );
              return;
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((prev) =>
                results.length === 0
                  ? 0
                  : (prev - 1 + results.length) % results.length,
              );
              return;
            }
            if (event.key === 'Enter' && open && results[activeIndex]) {
              event.preventDefault();
              handleSelect(results[activeIndex].path);
            }
          }}
          placeholder="Search 12 modules…"
          className="admin-input-field w-full h-9 rounded-lg pl-9 pr-8 text-xs sm:text-sm"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear module search"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute right-2 p-1 rounded cursor-pointer admin-btn-ghost"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Matching administrator modules"
          className="absolute left-0 right-0 top-full mt-2 z-50 rounded-xl overflow-hidden max-h-80 overflow-y-auto admin-sidebar-scroll"
          style={{
            backgroundColor: 'var(--admin-surface)',
            border: '1px solid var(--admin-border)',
            boxShadow: 'var(--admin-shadow-md)',
          }}
        >
          {results.length === 0 ? (
            <div className="px-4 py-5 text-center">
              <p
                className="text-xs font-medium"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                No matching modules
              </p>
              <p
                className="mt-1 text-xs"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                Try searching by module name, step, or keyword (e.g. products,
                3D, colors, settings).
              </p>
            </div>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    id={`${listboxId}-opt-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item.path)}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--admin-card-hover)'
                        : 'transparent',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: 'var(--admin-card)',
                          borderColor: 'var(--admin-border)',
                          color: isSelected
                            ? 'var(--admin-brand-gold-text)'
                            : 'var(--admin-text-secondary)',
                        }}
                      >
                        <AdminIcon name={item.icon} size={15} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className="text-xs font-medium truncate"
                          style={{ color: 'var(--admin-text-primary)' }}
                        >
                          {item.label}
                        </p>
                        <p
                          className="text-[11px] truncate"
                          style={{ color: 'var(--admin-text-secondary)' }}
                        >
                          {item.plannedStep} · {item.path}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <CornerDownLeft
                        size={13}
                        className="shrink-0"
                        style={{ color: 'var(--admin-text-muted)' }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
