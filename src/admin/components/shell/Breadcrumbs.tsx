import { ChevronRight } from 'lucide-react';
import type { AdminNavigationItem } from '../../types/admin';
import { getNavigationGroupForItem } from '../../navigation/registry';
import { useRouter } from '../../../router/RouterContext';

export interface BreadcrumbsProps {
  activeItem?: AdminNavigationItem;
  fallbackLabel?: string;
}

export function Breadcrumbs({
  activeItem,
  fallbackLabel = 'Workspace',
}: BreadcrumbsProps) {
  const { navigate } = useRouter();
  const group = activeItem ? getNavigationGroupForItem(activeItem) : undefined;

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
        <li className="shrink-0">
          <button
            type="button"
            onClick={() => navigate('/admin/dashboard')}
            className="cursor-pointer transition-colors hover:underline whitespace-nowrap"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            Admin
          </button>
        </li>
        {group && activeItem && activeItem.id !== 'dashboard' && (
          <>
            <li aria-hidden="true" className="hidden md:inline-flex shrink-0">
              <ChevronRight
                size={14}
                style={{ color: 'var(--admin-text-muted)' }}
              />
            </li>
            <li
              className="hidden md:inline-flex shrink-0 text-xs font-medium tracking-wide whitespace-nowrap"
              style={{ color: 'var(--admin-text-muted)' }}
            >
              {group.label}
            </li>
          </>
        )}
        <li aria-hidden="true" className="inline-flex shrink-0">
          <ChevronRight
            size={14}
            style={{ color: 'var(--admin-text-muted)' }}
          />
        </li>
        <li
          aria-current="page"
          className="font-medium truncate"
          style={{ color: 'var(--admin-text-primary)' }}
        >
          {activeItem ? activeItem.label : fallbackLabel}
        </li>
      </ol>
    </nav>
  );
}
