import type {
  AdminPreferences,
  AdminTheme,
  DemoAdminSession,
  DemoNotification,
} from '../types/admin';
import { isAdminPath, normalizePathname } from '../../router/RouterContext';

export const ADMIN_PREFERENCES_STORAGE_KEY = 'isabel_admin_preferences_v1';
export const ADMIN_SESSION_STORAGE_KEY = 'isabel_admin_demo_session_v1';

export const DEMO_ADMIN_EMAIL = 'admin@example.com';
export const DEMO_ADMIN_PASSWORD = 'IsabelDemo2026!';
export const DEMO_ADMIN_DISPLAY_NAME = 'Elena Reyes';
export const DEMO_ADMIN_ROLE = 'System Administrator (Demo)';
export const DEMO_AUTH_DISCLOSURE =
  'Demonstration environment. This frontend login is not production security.';

export const DEFAULT_ADMIN_PREFERENCES: AdminPreferences = {
  version: 1,
  theme: 'dark',
  sidebarCollapsed: false,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DemoCredentialsValidationResult {
  ok: boolean;
  fieldErrors: {
    email?: string;
    password?: string;
  };
  formError?: string;
}

export function isValidAdminTheme(value: unknown): value is AdminTheme {
  return value === 'dark' || value === 'light';
}

export function parseAdminPreferences(raw: string | null): AdminPreferences {
  if (!raw) return { ...DEFAULT_ADMIN_PREFERENCES };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_ADMIN_PREFERENCES };
    }
    const candidate = parsed as Record<string, unknown>;
    if (candidate.version !== 1) {
      return { ...DEFAULT_ADMIN_PREFERENCES };
    }
    const theme: AdminTheme = isValidAdminTheme(candidate.theme)
      ? candidate.theme
      : DEFAULT_ADMIN_PREFERENCES.theme;
    const sidebarCollapsed =
      typeof candidate.sidebarCollapsed === 'boolean'
        ? candidate.sidebarCollapsed
        : DEFAULT_ADMIN_PREFERENCES.sidebarCollapsed;
    return {
      version: 1,
      theme,
      sidebarCollapsed,
    };
  } catch {
    return { ...DEFAULT_ADMIN_PREFERENCES };
  }
}

export function parseDemoAdminSession(
  raw: string | null,
): DemoAdminSession | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Record<string, unknown>;
    if (
      candidate.version !== 1 ||
      candidate.authenticated !== true ||
      candidate.environment !== 'demonstration' ||
      typeof candidate.email !== 'string' ||
      typeof candidate.displayName !== 'string' ||
      typeof candidate.role !== 'string' ||
      typeof candidate.signedInAt !== 'string' ||
      typeof candidate.rememberSession !== 'boolean'
    ) {
      return null;
    }

    // Never accept or carry any accidental password fields
    return {
      version: 1,
      authenticated: true,
      email: candidate.email,
      displayName: candidate.displayName,
      role: candidate.role,
      rememberSession: candidate.rememberSession,
      signedInAt: candidate.signedInAt,
      environment: 'demonstration',
    };
  } catch {
    return null;
  }
}

function getSafeStorage(kind: 'local' | 'session'): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadAdminPreferences(
  storage: StorageLike | null = getSafeStorage('local'),
): AdminPreferences {
  if (!storage) return { ...DEFAULT_ADMIN_PREFERENCES };
  try {
    return parseAdminPreferences(storage.getItem(ADMIN_PREFERENCES_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_ADMIN_PREFERENCES };
  }
}

export function saveAdminPreferences(
  preferences: AdminPreferences,
  storage: StorageLike | null = getSafeStorage('local'),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ADMIN_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function loadDemoAdminSession(
  local: StorageLike | null = getSafeStorage('local'),
  session: StorageLike | null = getSafeStorage('session'),
): DemoAdminSession | null {
  try {
    const fromSession = session
      ? parseDemoAdminSession(session.getItem(ADMIN_SESSION_STORAGE_KEY))
      : null;
    if (fromSession) return fromSession;
  } catch {
    // Ignore storage read error and try localStorage
  }

  try {
    const fromLocal = local
      ? parseDemoAdminSession(local.getItem(ADMIN_SESSION_STORAGE_KEY))
      : null;
    if (fromLocal) return fromLocal;
  } catch {
    // Ignore storage read error
  }

  return null;
}

export function saveDemoAdminSession(
  demoSession: DemoAdminSession,
  local: StorageLike | null = getSafeStorage('local'),
  session: StorageLike | null = getSafeStorage('session'),
): boolean {
  // Always explicitly serialize whitelisted non-secret fields only
  const payload = JSON.stringify({
    version: 1,
    authenticated: true,
    email: demoSession.email,
    displayName: demoSession.displayName,
    role: demoSession.role,
    rememberSession: demoSession.rememberSession,
    signedInAt: demoSession.signedInAt,
    environment: 'demonstration',
  });

  try {
    if (demoSession.rememberSession) {
      session?.removeItem(ADMIN_SESSION_STORAGE_KEY);
      if (!local) return false;
      local.setItem(ADMIN_SESSION_STORAGE_KEY, payload);
      return true;
    }

    local?.removeItem(ADMIN_SESSION_STORAGE_KEY);
    if (!session) return false;
    session.setItem(ADMIN_SESSION_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function clearDemoAdminSession(
  local: StorageLike | null = getSafeStorage('local'),
  session: StorageLike | null = getSafeStorage('session'),
): void {
  try {
    local?.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
  try {
    session?.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

export function validateDemoCredentials(
  emailInput: string,
  passwordInput: string,
): DemoCredentialsValidationResult {
  const email = emailInput.trim();
  const fieldErrors: { email?: string; password?: string } = {};

  if (!email) {
    fieldErrors.email = 'Enter your administrator email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = 'Enter a valid email address format.';
  }

  if (!passwordInput) {
    fieldErrors.password = 'Enter your demonstration password.';
  }

  if (fieldErrors.email || fieldErrors.password) {
    return { ok: false, fieldErrors };
  }

  if (
    email.toLowerCase() !== DEMO_ADMIN_EMAIL.toLowerCase() ||
    passwordInput !== DEMO_ADMIN_PASSWORD
  ) {
    return {
      ok: false,
      fieldErrors: {},
      formError:
        'Invalid demo credentials. Use the demonstration email and password shown below.',
    };
  }

  return { ok: true, fieldErrors: {} };
}

export function createDemoAdminSession(
  email: string,
  rememberSession: boolean,
  now: Date = new Date(),
): DemoAdminSession {
  return {
    version: 1,
    authenticated: true,
    email: email.trim().toLowerCase(),
    displayName: DEMO_ADMIN_DISPLAY_NAME,
    role: DEMO_ADMIN_ROLE,
    rememberSession,
    signedInAt: now.toISOString(),
    environment: 'demonstration',
  };
}

/**
 * Sanitize an intended post-login redirect target so it can ONLY point to
 * an internal /admin/* module route (excluding /admin/login and external URLs).
 */
export function sanitizeAdminRedirect(target: string | null | undefined): string {
  const fallback = '/admin/dashboard';
  if (!target || typeof target !== 'string') return fallback;

  const trimmed = target.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('://') ||
    trimmed.includes('\\')
  ) {
    return fallback;
  }

  // Strip query/hash for path validation while preventing script/protocol injections
  const [rawPath] = trimmed.split(/[?#]/);
  const normalized = normalizePathname(rawPath);

  if (
    !isAdminPath(normalized) ||
    normalized === '/admin' ||
    normalized === '/admin/login'
  ) {
    return fallback;
  }

  return normalized;
}

export function createInitialDemoNotifications(): DemoNotification[] {
  return [
    {
      id: 'notif-step01-foundation',
      title: 'Step 01 Foundation Active',
      message:
        'Shared dashboard shell, demo authentication flow, and 12-module navigation registry are online.',
      category: 'foundation',
      timestampLabel: 'Step 01',
      read: false,
    },
    {
      id: 'notif-phase01-baseline',
      title: 'Phase 01 Baseline Preserved',
      message:
        'Public storefront, 5 official products, 16 WebP assets, and calibrated 3D rendering remain protected.',
      category: 'baseline',
      timestampLabel: 'Baseline',
      read: false,
    },
    {
      id: 'notif-next-step02',
      title: 'Next Planned Milestone: Step 02',
      message:
        'Dashboard Overview workspace and functional module editors will proceed after Step 01 acceptance.',
      category: 'roadmap',
      timestampLabel: 'Roadmap',
      read: true,
    },
  ];
}
