import { useState, type ReactNode } from 'react';
import type { AdminNavigationItem } from '../types/admin';
import { ADMIN_ENVIRONMENT } from '../navigation/registry';
import { AdminHeader } from '../components/shell/AdminHeader';
import { AdminSidebar } from '../components/shell/AdminSidebar';
import { ToastViewport } from '../components/ui/Toast';

export interface AdminLayoutProps {
  activeItem?: AdminNavigationItem;
  fallbackTitle?: string;
  children: ReactNode;
}

export function AdminLayout({
  activeItem,
  fallbackTitle,
  children,
}: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-[100svh] w-full">
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminHeader
          activeItem={activeItem}
          fallbackTitle={fallbackTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        <footer
          className="border-t mt-auto"
          style={{
            borderColor: 'var(--admin-border)',
            backgroundColor: 'var(--admin-surface)',
          }}
        >
          <div
            className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs"
            style={{ color: 'var(--admin-text-secondary)' }}
          >
            <p className="text-center sm:text-left">
              Isabel Frozen Products by EMG Excelente Foods Inc · Administrator
              Workspace
            </p>
            <p className="admin-mono text-[11px] text-center sm:text-right">
              {ADMIN_ENVIRONMENT.phaseLabel} · {ADMIN_ENVIRONMENT.stepLabel} ·
              Demonstration Environment
            </p>
          </div>
        </footer>
      </div>

      <ToastViewport />
    </div>
  );
}
