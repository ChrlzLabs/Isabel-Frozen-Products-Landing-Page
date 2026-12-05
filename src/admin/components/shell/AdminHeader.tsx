import { useState } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import type { AdminNavigationItem } from '../../types/admin';
import { useAdmin } from '../../state/AdminContext';
import { Breadcrumbs } from './Breadcrumbs';
import { NavigationSearch } from './NavigationSearch';
import { NotificationMenu } from './NotificationMenu';
import { ProfileMenu } from './ProfileMenu';
import { ThemeToggle } from './ThemeToggle';

export interface AdminHeaderProps {
  activeItem?: AdminNavigationItem;
  fallbackTitle?: string;
  onOpenMobileMenu: () => void;
}

export function AdminHeader({
  activeItem,
  fallbackTitle,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  const { sidebarCollapsed, toggleSidebarCollapsed } = useAdmin();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-30 border-b"
      style={{
        backgroundColor: 'var(--admin-surface)',
        borderColor: 'var(--admin-border)',
      }}
    >
      <div className="h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Sidebar toggle + Breadcrumbs */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            data-testid="mobile-menu-button"
            className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border cursor-pointer shrink-0 admin-btn-secondary"
          >
            <Menu size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex items-center justify-center h-9 w-9 rounded-lg border cursor-pointer shrink-0 admin-btn-secondary"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={16} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={16} aria-hidden="true" />
            )}
          </button>

          <Breadcrumbs activeItem={activeItem} fallbackLabel={fallbackTitle} />
        </div>

        {/* Right: Search + Theme + Notifications + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden md:block w-56 xl:w-72">
            <NavigationSearch />
          </div>

          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label={mobileSearchOpen ? 'Close module search' : 'Open module search'}
            aria-expanded={mobileSearchOpen}
            className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border cursor-pointer shrink-0 admin-btn-secondary"
          >
            {mobileSearchOpen ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <Search size={16} aria-hidden="true" />
            )}
          </button>

          <ThemeToggle />
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>

      {/* Collapsible mobile search bar */}
      {mobileSearchOpen && (
        <div
          className="md:hidden px-3 pb-3 pt-1 border-t"
          style={{ borderColor: 'var(--admin-border-subtle)' }}
        >
          <NavigationSearch />
        </div>
      )}
    </header>
  );
}
