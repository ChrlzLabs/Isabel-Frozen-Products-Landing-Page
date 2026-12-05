import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import type {
  AdminPreferences,
  AdminTheme,
  AdminToastItem,
  DemoAdminSession,
  DemoNotification,
  ThemeTransitionOrigin,
} from '../types/admin';
import {
  clearDemoAdminSession,
  createDemoAdminSession,
  createInitialDemoNotifications,
  loadAdminPreferences,
  loadDemoAdminSession,
  saveAdminPreferences,
  saveDemoAdminSession,
} from './storage';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface AdminContextValue {
  session: DemoAdminSession | null;
  isAuthenticated: boolean;
  preferences: AdminPreferences;
  theme: AdminTheme;
  sidebarCollapsed: boolean;
  reducedMotion: boolean;
  notifications: readonly DemoNotification[];
  unreadNotificationCount: number;
  toasts: readonly AdminToastItem[];
  signInDemo: (email: string, rememberSession: boolean) => DemoAdminSession;
  signOutDemo: () => void;
  setTheme: (nextTheme: AdminTheme, origin?: ThemeTransitionOrigin) => void;
  toggleTheme: (origin?: ThemeTransitionOrigin) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addToast: (toast: Omit<AdminToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function computeMaxRadius(x: number, y: number): number {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const h = typeof window !== 'undefined' ? window.innerHeight : 900;
  return Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [session, setSession] = useState<DemoAdminSession | null>(() =>
    loadDemoAdminSession(),
  );
  const [preferences, setPreferences] = useState<AdminPreferences>(() =>
    loadAdminPreferences(),
  );
  const [notifications, setNotifications] = useState<DemoNotification[]>(() =>
    createInitialDemoNotifications(),
  );
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);
  const toastCounterRef = useRef(0);
  const isTransitioningThemeRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<AdminToastItem, 'id'>) => {
      toastCounterRef.current += 1;
      const id = `admin-toast-${toastCounterRef.current}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, 4200);
      }
    },
    [],
  );

  // Sync admin theme attribute on html ONLY while AdminProvider is mounted,
  // and clean up completely on unmount so public storefront never sees it.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-admin-active', 'true');
    html.setAttribute('data-admin-theme', preferences.theme);
    return () => {
      html.removeAttribute('data-admin-active');
      html.removeAttribute('data-admin-theme');
      html.removeAttribute('data-admin-theme-transition');
    };
  }, [preferences.theme]);

  // Persist preferences whenever they change
  useEffect(() => {
    saveAdminPreferences(preferences);
  }, [preferences]);

  const applyThemeWithCircularReveal = useCallback(
    (nextTheme: AdminTheme, origin?: ThemeTransitionOrigin) => {
      if (nextTheme === preferences.theme) return;

      const commitTheme = () => {
        setPreferences((prev) => {
          if (prev.theme === nextTheme) return prev;
          return { ...prev, theme: nextTheme };
        });
      };

      if (
        typeof document === 'undefined' ||
        typeof window === 'undefined' ||
        reducedMotion ||
        isTransitioningThemeRef.current
      ) {
        commitTheme();
        return;
      }

      const x =
        origin && Number.isFinite(origin.x)
          ? origin.x
          : window.innerWidth - 72;
      const y = origin && Number.isFinite(origin.y) ? origin.y : 32;
      const endRadius = computeMaxRadius(x, y);

      if (typeof document.startViewTransition === 'function') {
        isTransitioningThemeRef.current = true;
        document.documentElement.setAttribute(
          'data-admin-theme-transition',
          'radial',
        );

        try {
          const transition = document.startViewTransition(() => {
            flushSync(() => {
              commitTheme();
            });
            document.documentElement.setAttribute(
              'data-admin-theme',
              nextTheme,
            );
          });

          transition.ready
            .then(() => {
              document.documentElement.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: 420,
                  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  pseudoElement: '::view-transition-new(root)',
                },
              );
            })
            .catch(() => {
              // Fall back cleanly if pseudo-element animation is unsupported
            });

          transition.finished
            .catch(() => {})
            .finally(() => {
              document.documentElement.removeAttribute(
                'data-admin-theme-transition',
              );
              isTransitioningThemeRef.current = false;
            });
          return;
        } catch {
          document.documentElement.removeAttribute(
            'data-admin-theme-transition',
          );
          isTransitioningThemeRef.current = false;
        }
      }

      // Fallback radial pulse overlay for browsers without View Transitions API
      isTransitioningThemeRef.current = true;
      const overlay = document.createElement('div');
      overlay.className = 'admin-radial-theme-fallback';
      overlay.style.backgroundColor =
        nextTheme === 'dark' ? '#111318' : '#F8F7F5';
      overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
      document.body.appendChild(overlay);

      commitTheme();

      const anim = overlay.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.72 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 },
        ],
        {
          duration: 380,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );

      anim.onfinish = () => {
        overlay.remove();
        isTransitioningThemeRef.current = false;
      };
      anim.oncancel = () => {
        overlay.remove();
        isTransitioningThemeRef.current = false;
      };
    },
    [preferences.theme, reducedMotion],
  );

  const toggleTheme = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      const nextTheme: AdminTheme =
        preferences.theme === 'dark' ? 'light' : 'dark';
      applyThemeWithCircularReveal(nextTheme, origin);
    },
    [preferences.theme, applyThemeWithCircularReveal],
  );

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setPreferences((prev) => {
      if (prev.sidebarCollapsed === collapsed) return prev;
      return { ...prev, sidebarCollapsed: collapsed };
    });
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      sidebarCollapsed: !prev.sidebarCollapsed,
    }));
  }, []);

  const signInDemo = useCallback(
    (email: string, rememberSession: boolean): DemoAdminSession => {
      const nextSession = createDemoAdminSession(email, rememberSession);
      saveDemoAdminSession(nextSession);
      setSession(nextSession);
      return nextSession;
    },
    [],
  );

  const signOutDemo = useCallback(() => {
    clearDemoAdminSession();
    setSession(null);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const value = useMemo<AdminContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session?.authenticated),
      preferences,
      theme: preferences.theme,
      sidebarCollapsed: preferences.sidebarCollapsed,
      reducedMotion,
      notifications,
      unreadNotificationCount,
      toasts,
      signInDemo,
      signOutDemo,
      setTheme: applyThemeWithCircularReveal,
      toggleTheme,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      markNotificationRead,
      markAllNotificationsRead,
      addToast,
      dismissToast,
    }),
    [
      session,
      preferences,
      reducedMotion,
      notifications,
      unreadNotificationCount,
      toasts,
      signInDemo,
      signOutDemo,
      applyThemeWithCircularReveal,
      toggleTheme,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      markNotificationRead,
      markAllNotificationsRead,
      addToast,
      dismissToast,
    ],
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used within AdminProvider');
  }
  return ctx;
}
