import { useEffect } from 'react';
import './styles/admin.css';
import { AdminProvider, useAdmin } from './state/AdminContext';
import { sanitizeAdminRedirect } from './state/storage';
import { getNavigationItemByPath } from './navigation/registry';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { PlannedModulePage } from './pages/PlannedModulePage';
import { AdminNotFoundPage } from './pages/AdminNotFoundPage';
import { LoadingState } from './components/ui/States';
import { normalizePathname, useRouter } from '../router/RouterContext';

const PUBLIC_DOCUMENT_TITLE =
  'Isabel Frozen Products | Discover Your Favorites';

function AdminRoutes() {
  const { location, navigate } = useRouter();
  const { isAuthenticated, theme } = useAdmin();

  const pathname = normalizePathname(location.pathname);
  const isLoginRoute = pathname === '/admin/login';
  const isBareAdminRoute = pathname === '/admin';
  const matchedNavItem = getNavigationItemByPath(pathname);

  // Sync document title while inside /admin/* and restore public title on unmount
  useEffect(() => {
    if (isLoginRoute) {
      document.title = 'Sign In | Isabel Frozen Products Admin';
    } else if (matchedNavItem) {
      document.title = `${matchedNavItem.label} | Isabel Frozen Products Admin`;
    } else {
      document.title = 'Administrator | Isabel Frozen Products';
    }

    return () => {
      document.title = PUBLIC_DOCUMENT_TITLE;
    };
  }, [isLoginRoute, matchedNavItem]);

  // Auth guards & /admin root redirect
  useEffect(() => {
    if (isBareAdminRoute) {
      navigate(isAuthenticated ? '/admin/dashboard' : '/admin/login', {
        replace: true,
      });
      return;
    }

    if (!isAuthenticated && !isLoginRoute) {
      const safeTarget = sanitizeAdminRedirect(pathname);
      const query =
        safeTarget !== '/admin/dashboard'
          ? `?redirect=${encodeURIComponent(safeTarget)}`
          : '';
      navigate(`/admin/login${query}`, { replace: true });
      return;
    }

    if (isAuthenticated && isLoginRoute) {
      const intended = sanitizeAdminRedirect(
        new URLSearchParams(location.search).get('redirect'),
      );
      navigate(intended, { replace: true });
    }
  }, [
    isBareAdminRoute,
    isAuthenticated,
    isLoginRoute,
    pathname,
    location.search,
    navigate,
  ]);

  let content = null;

  if (isBareAdminRoute) {
    content = <LoadingState label="Redirecting to administrator workspace…" />;
  } else if (isLoginRoute) {
    content = isAuthenticated ? (
      <LoadingState label="Opening dashboard…" />
    ) : (
      <AdminLoginPage />
    );
  } else if (!isAuthenticated) {
    content = <LoadingState label="Redirecting to administrator login…" />;
  } else if (pathname === '/admin/dashboard') {
    content = (
      <AdminLayout activeItem={matchedNavItem}>
        <AdminDashboardPage />
      </AdminLayout>
    );
  } else if (matchedNavItem) {
    content = (
      <AdminLayout activeItem={matchedNavItem}>
        <PlannedModulePage item={matchedNavItem} />
      </AdminLayout>
    );
  } else {
    content = (
      <AdminLayout fallbackTitle="Route Not Found">
        <AdminNotFoundPage />
      </AdminLayout>
    );
  }

  return (
    <div
      className="admin-root"
      data-admin-theme={theme}
      data-testid="admin-root"
    >
      {content}
    </div>
  );
}

export default function AdminApp() {
  return (
    <AdminProvider>
      <AdminRoutes />
    </AdminProvider>
  );
}
