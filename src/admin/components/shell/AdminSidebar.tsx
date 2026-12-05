import { ExternalLink, LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { ADMIN_NAVIGATION_GROUPS } from '../../navigation/registry';
import { useAdmin } from '../../state/AdminContext';
import { useRouter, normalizePathname } from '../../../router/RouterContext';
import { LOCAL_LOGO_URL } from '../../../data/products';
import { AdminIcon } from '../ui/AdminIcon';
import { Drawer } from '../ui/Drawer';
import { Tooltip } from '../ui/Tooltip';

export interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarContentProps {
  collapsed: boolean;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
}

function SidebarContent({
  collapsed,
  isMobileDrawer = false,
  onCloseMobile,
}: SidebarContentProps) {
  const { location, navigate } = useRouter();
  const { signOutDemo, toggleSidebarCollapsed, addToast } = useAdmin();
  const currentPath = normalizePathname(location.pathname);

  const handleNavigate = (path: string) => {
    navigate(path);
    if (isMobileDrawer) {
      onCloseMobile?.();
    }
  };

  const handleLogout = () => {
    signOutDemo();
    if (isMobileDrawer) {
      onCloseMobile?.();
    }
    addToast({
      title: 'Signed out',
      description: 'Demo administrator session cleared.',
      variant: 'info',
    });
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand header */}
      <div
        className={`flex items-center h-16 shrink-0 border-b ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
        style={{ borderColor: 'var(--admin-border)' }}
      >
        <button
          type="button"
          onClick={() => handleNavigate('/admin/dashboard')}
          aria-label="Isabel Admin Dashboard"
          className={`flex items-center gap-2.5 min-w-0 cursor-pointer text-left rounded-lg py-1 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <span
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border p-1"
            style={{
              backgroundColor: 'var(--admin-card)',
              borderColor: 'var(--admin-border)',
            }}
          >
            <img
              src={LOCAL_LOGO_URL}
              alt="Isabel Frozen Products"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p
                className="text-sm font-semibold tracking-tight truncate leading-tight"
                style={{ color: 'var(--admin-text-primary)' }}
              >
                Isabel Admin
              </p>
              <p
                className="text-[11px] truncate leading-tight mt-0.5"
                style={{ color: 'var(--admin-text-secondary)' }}
              >
                Phase 02 · Step 01
              </p>
            </div>
          )}
        </button>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg cursor-pointer admin-btn-ghost shrink-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Grouped module navigation */}
      <nav
        aria-label="Administrator modules"
        className={`flex-1 min-h-0 overflow-y-auto admin-sidebar-scroll py-4 ${
          collapsed ? 'px-2 space-y-4' : 'px-3 space-y-5'
        }`}
      >
        {ADMIN_NAVIGATION_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            {!collapsed ? (
              <p
                className="px-2.5 pb-1 text-[10px] font-semibold tracking-[0.11em]"
                style={{ color: 'var(--admin-text-muted)' }}
              >
                {group.label}
              </p>
            ) : (
              <div
                className="mx-2 my-1.5 border-t"
                style={{ borderColor: 'var(--admin-border-subtle)' }}
                aria-hidden="true"
              />
            )}

            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = currentPath === item.path;
                const button = (
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={`group w-full flex items-center rounded-lg text-left cursor-pointer transition-colors ${
                      collapsed
                        ? 'justify-center h-10 px-0'
                        : 'gap-2.5 px-2.5 py-2'
                    }`}
                    style={{
                      backgroundColor: isActive
                        ? 'var(--admin-brand-red-soft)'
                        : 'transparent',
                      color: isActive
                        ? 'var(--admin-text-primary)'
                        : 'var(--admin-text-secondary)',
                      border: isActive
                        ? '1px solid rgba(172, 3, 3, 0.34)'
                        : '1px solid transparent',
                    }}
                  >
                    <span
                      className="shrink-0 inline-flex items-center justify-center"
                      style={{
                        color: isActive
                          ? 'var(--admin-brand-gold-text)'
                          : 'currentColor',
                      }}
                    >
                      <AdminIcon name={item.icon} size={17} />
                    </span>
                    {!collapsed && (
                      <span className="flex-1 min-w-0 text-[13px] font-medium truncate">
                        {item.label}
                      </span>
                    )}
                  </button>
                );

                return (
                  <li key={item.id}>
                    <Tooltip label={item.label} enabled={collapsed} side="right">
                      {button}
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom utility actions */}
      <div
        className={`shrink-0 border-t py-3 space-y-1 ${
          collapsed ? 'px-2' : 'px-3'
        }`}
        style={{ borderColor: 'var(--admin-border)' }}
      >
        {!isMobileDrawer && (
          <Tooltip
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            enabled={collapsed}
            side="right"
          >
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              data-testid="sidebar-collapse-toggle"
              className={`w-full flex items-center rounded-lg text-xs font-medium cursor-pointer admin-btn-ghost ${
                collapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 h-9'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen size={16} aria-hidden="true" />
              ) : (
                <>
                  <PanelLeftClose size={16} aria-hidden="true" />
                  <span className="truncate">Collapse Sidebar</span>
                </>
              )}
            </button>
          </Tooltip>
        )}

        <Tooltip label="View Public Website" enabled={collapsed} side="right">
          <button
            type="button"
            onClick={() => handleNavigate('/')}
            aria-label={collapsed ? 'View Public Website' : undefined}
            className={`w-full flex items-center rounded-lg text-xs font-medium cursor-pointer admin-btn-ghost ${
              collapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 h-9'
            }`}
          >
            <ExternalLink size={16} aria-hidden="true" />
            {!collapsed && <span className="truncate">View Public Website</span>}
          </button>
        </Tooltip>

        <Tooltip label="Logout" enabled={collapsed} side="right">
          <button
            type="button"
            onClick={handleLogout}
            aria-label={collapsed ? 'Logout' : undefined}
            className={`w-full flex items-center rounded-lg text-xs font-medium cursor-pointer admin-interactive-row ${
              collapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 h-9'
            }`}
            style={{ color: 'var(--admin-error-text)' }}
          >
            <LogOut size={16} aria-hidden="true" />
            {!collapsed && <span className="truncate">Logout</span>}
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

export function AdminSidebar({
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const { sidebarCollapsed } = useAdmin();

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        aria-label="Administrator navigation"
        data-testid="admin-desktop-sidebar"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className={`hidden lg:flex flex-col shrink-0 h-screen sticky top-0 border-r transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
        style={{
          backgroundColor: 'var(--admin-surface)',
          borderColor: 'var(--admin-border)',
        }}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      <Drawer
        open={mobileOpen}
        onClose={onCloseMobile}
        title="Administrator navigation"
        side="left"
        hideHeader
      >
        <SidebarContent
          collapsed={false}
          isMobileDrawer
          onCloseMobile={onCloseMobile}
        />
      </Drawer>
    </>
  );
}
