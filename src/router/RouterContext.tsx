import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface RouteLocation {
  pathname: string;
  search: string;
  hash: string;
}

export interface NavigateOptions {
  replace?: boolean;
  resetScroll?: boolean;
}

interface RouterContextValue {
  location: RouteLocation;
  navigate: (to: string, options?: NavigateOptions) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  let clean = pathname.trim();
  if (!clean.startsWith('/')) {
    clean = `/${clean}`;
  }
  // Collapse duplicate slashes
  clean = clean.replace(/\/{2,}/g, '/');
  // Strip trailing slash except for root "/"
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1);
  }
  return clean;
}

export function isAdminPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return normalized === '/admin' || normalized.startsWith('/admin/');
}

function readWindowLocation(): RouteLocation {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '', hash: '' };
  }
  return {
    pathname: normalizePathname(window.location.pathname),
    search: window.location.search || '',
    hash: window.location.hash || '',
  };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<RouteLocation>(() =>
    readWindowLocation(),
  );

  useEffect(() => {
    const handlePopState = () => {
      setLocation(readWindowLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = useCallback((to: string, options?: NavigateOptions) => {
    if (typeof window === 'undefined') return;
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) {
      // Prevent cross-origin open redirects via internal router
      return;
    }

    const nextPathname = normalizePathname(url.pathname);
    const nextSearch = url.search || '';
    const nextHash = url.hash || '';
    const targetHref = `${nextPathname}${nextSearch}${nextHash}`;

    const currentHref = `${normalizePathname(window.location.pathname)}${window.location.search || ''}${window.location.hash || ''}`;
    if (targetHref !== currentHref) {
      if (options?.replace) {
        window.history.replaceState(null, '', targetHref);
      } else {
        window.history.pushState(null, '', targetHref);
      }
    }

    setLocation({
      pathname: nextPathname,
      search: nextSearch,
      hash: nextHash,
    });

    if (options?.resetScroll !== false) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, []);

  const value = useMemo(
    () => ({
      location,
      navigate,
    }),
    [location, navigate],
  );

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used within RouterProvider');
  }
  return ctx;
}
