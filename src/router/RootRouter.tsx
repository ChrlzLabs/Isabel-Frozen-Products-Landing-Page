import { lazy, Suspense } from 'react';
import App from '../App';
import { isAdminPath, RouterProvider, useRouter } from './RouterContext';

const AdminApp = lazy(() => import('../admin/AdminApp'));

function AdminLazyFallback() {
  return (
    <div
      style={{
        minHeight: '100svh',
        width: '100%',
        backgroundColor: '#111318',
        color: '#9CA3AF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        fontSize: '14px',
      }}
      role="status"
      aria-live="polite"
    >
      Loading Isabel Administrator Workspace…
    </div>
  );
}

function ActiveRouteTree() {
  const { location } = useRouter();

  if (isAdminPath(location.pathname)) {
    return (
      <Suspense fallback={<AdminLazyFallback />}>
        <AdminApp />
      </Suspense>
    );
  }

  // Protected Phase 01 Public Website — completely untouched
  return <App />;
}

export function RootRouter() {
  return (
    <RouterProvider>
      <ActiveRouteTree />
    </RouterProvider>
  );
}
