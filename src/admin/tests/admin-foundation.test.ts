import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAdminPath,
  normalizePathname,
} from '../../router/RouterContext';
import {
  ADMIN_NAVIGATION_GROUPS,
  ADMIN_NAVIGATION_ITEMS,
  PHASE_01_RECORDED_BASELINE,
  PHASE_02_ROADMAP,
  getNavigationItemByPath,
  searchAdminNavigation,
} from '../navigation/registry';
import {
  ADMIN_PREFERENCES_STORAGE_KEY,
  ADMIN_SESSION_STORAGE_KEY,
  DEFAULT_ADMIN_PREFERENCES,
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSWORD,
  DEMO_AUTH_DISCLOSURE,
  clearDemoAdminSession,
  createDemoAdminSession,
  createInitialDemoNotifications,
  loadAdminPreferences,
  loadDemoAdminSession,
  parseAdminPreferences,
  parseDemoAdminSession,
  sanitizeAdminRedirect,
  saveAdminPreferences,
  saveDemoAdminSession,
  validateDemoCredentials,
  type StorageLike,
} from '../state/storage';
import { PRODUCTS } from '../../data/products';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem() {
      throw new Error('Storage disabled');
    },
    setItem() {
      throw new Error('Quota exceeded');
    },
    removeItem() {
      throw new Error('Storage disabled');
    },
  };
}

test('router path normalization and admin route isolation detection', () => {
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/admin/'), '/admin');
  assert.equal(normalizePathname('/admin//dashboard/'), '/admin/dashboard');
  assert.equal(isAdminPath('/'), false);
  assert.equal(isAdminPath('/shop'), false);
  assert.equal(isAdminPath('/administrator'), false);
  assert.equal(isAdminPath('/admin'), true);
  assert.equal(isAdminPath('/admin/login'), true);
  assert.equal(isAdminPath('/admin/studio/packaging'), true);
});

test('centralized navigation registry defines all 12 modules across 5 groups and 14 roadmap steps', () => {
  assert.equal(ADMIN_NAVIGATION_ITEMS.length, 12);
  assert.equal(ADMIN_NAVIGATION_GROUPS.length, 5);
  assert.equal(PHASE_02_ROADMAP.length, 14);

  const groupedCount = ADMIN_NAVIGATION_GROUPS.reduce(
    (sum, group) => sum + group.items.length,
    0,
  );
  assert.equal(groupedCount, 12);

  const uniqueIds = new Set(ADMIN_NAVIGATION_ITEMS.map((item) => item.id));
  const uniquePaths = new Set(ADMIN_NAVIGATION_ITEMS.map((item) => item.path));
  assert.equal(uniqueIds.size, 12);
  assert.equal(uniquePaths.size, 12);

  const expectedPaths = [
    '/admin/dashboard',
    '/admin/products',
    '/admin/featured-products',
    '/admin/assets',
    '/admin/bundles',
    '/admin/studio/packaging',
    '/admin/studio/colors',
    '/admin/studio/motion',
    '/admin/content',
    '/admin/preview',
    '/admin/history',
    '/admin/settings',
  ];
  for (const route of expectedPaths) {
    assert.ok(
      getNavigationItemByPath(route),
      `Expected route ${route} in navigation registry`,
    );
  }
});

test('local navigation search matches by label, keyword, step, and handles empty or unmatched queries', () => {
  assert.equal(searchAdminNavigation('').length, 12);
  assert.equal(searchAdminNavigation('   ').length, 12);

  const threeDMatches = searchAdminNavigation('3D');
  assert.ok(threeDMatches.some((item) => item.id === 'studio-packaging'));

  const colorMatches = searchAdminNavigation('wcag');
  assert.equal(colorMatches.length, 1);
  assert.equal(colorMatches[0]?.id, 'studio-colors');

  const stepMatches = searchAdminNavigation('Step 13');
  assert.equal(stepMatches.length, 1);
  assert.equal(stepMatches[0]?.id, 'settings');

  assert.equal(searchAdminNavigation('nonexistent-xyz-module').length, 0);
});

test('demo credential validation enforces required fields, email format, and exact demo credentials', () => {
  const emptyResult = validateDemoCredentials('', '');
  assert.equal(emptyResult.ok, false);
  assert.ok(emptyResult.fieldErrors.email);
  assert.ok(emptyResult.fieldErrors.password);

  const badEmail = validateDemoCredentials('not-an-email', DEMO_ADMIN_PASSWORD);
  assert.equal(badEmail.ok, false);
  assert.ok(badEmail.fieldErrors.email);

  const wrongPassword = validateDemoCredentials(DEMO_ADMIN_EMAIL, 'wrong');
  assert.equal(wrongPassword.ok, false);
  assert.ok(wrongPassword.formError);

  const valid = validateDemoCredentials(
    `  ${DEMO_ADMIN_EMAIL.toUpperCase()}  `,
    DEMO_ADMIN_PASSWORD,
  );
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.fieldErrors, {});
  assert.equal(valid.formError, undefined);
  assert.equal(
    DEMO_AUTH_DISCLOSURE,
    'Demonstration environment. This frontend login is not production security.',
  );
});

test('redirect sanitizer prevents open redirects and preserves safe /admin/* destinations', () => {
  assert.equal(sanitizeAdminRedirect(null), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect(''), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('/admin'), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('/admin/login'), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('https://evil.example/admin/products'), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('//evil.example/admin/products'), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('/'), '/admin/dashboard');
  assert.equal(sanitizeAdminRedirect('/admin/products'), '/admin/products');
  assert.equal(sanitizeAdminRedirect('/admin/studio/packaging/'), '/admin/studio/packaging');
});

test('preferences persistence parses valid values and safely falls back on missing, corrupted, or unavailable storage', () => {
  assert.deepEqual(parseAdminPreferences(null), DEFAULT_ADMIN_PREFERENCES);
  assert.deepEqual(parseAdminPreferences('{invalid-json'), DEFAULT_ADMIN_PREFERENCES);
  assert.deepEqual(
    parseAdminPreferences(JSON.stringify({ version: 99, theme: 'light' })),
    DEFAULT_ADMIN_PREFERENCES,
  );
  assert.deepEqual(
    parseAdminPreferences(
      JSON.stringify({ version: 1, theme: 'light', sidebarCollapsed: true }),
    ),
    { version: 1, theme: 'light', sidebarCollapsed: true },
  );

  const mem = createMemoryStorage();
  assert.equal(
    saveAdminPreferences(
      { version: 1, theme: 'light', sidebarCollapsed: true },
      mem,
    ),
    true,
  );
  assert.ok(mem.store.has(ADMIN_PREFERENCES_STORAGE_KEY));
  assert.deepEqual(loadAdminPreferences(mem), {
    version: 1,
    theme: 'light',
    sidebarCollapsed: true,
  });

  const broken = createThrowingStorage();
  assert.deepEqual(loadAdminPreferences(broken), DEFAULT_ADMIN_PREFERENCES);
  assert.equal(saveAdminPreferences(DEFAULT_ADMIN_PREFERENCES, broken), false);
});

test('demo session persistence honors Remember Demo Session, never stores passwords, and clears cleanly', () => {
  const local = createMemoryStorage();
  const session = createMemoryStorage();

  // Remember checked -> localStorage only
  const remembered = createDemoAdminSession(DEMO_ADMIN_EMAIL, true);
  assert.equal(saveDemoAdminSession(remembered, local, session), true);
  assert.ok(local.store.has(ADMIN_SESSION_STORAGE_KEY));
  assert.equal(session.store.has(ADMIN_SESSION_STORAGE_KEY), false);

  const rawStored = local.store.get(ADMIN_SESSION_STORAGE_KEY) ?? '';
  assert.equal(rawStored.includes(DEMO_ADMIN_PASSWORD), false);
  assert.equal(rawStored.includes('password'), false);
  assert.equal(loadDemoAdminSession(local, session)?.email, DEMO_ADMIN_EMAIL);

  // Remember unchecked -> sessionStorage only and clears localStorage
  const transient = createDemoAdminSession(DEMO_ADMIN_EMAIL, false);
  assert.equal(saveDemoAdminSession(transient, local, session), true);
  assert.equal(local.store.has(ADMIN_SESSION_STORAGE_KEY), false);
  assert.ok(session.store.has(ADMIN_SESSION_STORAGE_KEY));
  assert.equal(loadDemoAdminSession(local, session)?.rememberSession, false);

  // Logout clears both
  clearDemoAdminSession(local, session);
  assert.equal(loadDemoAdminSession(local, session), null);

  // Resilient against corrupted JSON / unsupported version / throwing storage
  assert.equal(parseDemoAdminSession('{bad-json'), null);
  assert.equal(
    parseDemoAdminSession(JSON.stringify({ version: 2, authenticated: true })),
    null,
  );
  assert.equal(
    loadDemoAdminSession(createThrowingStorage(), createThrowingStorage()),
    null,
  );
});

test('Phase 01 protected baseline catalog and notifications remain intact', () => {
  assert.equal(PRODUCTS.length, PHASE_01_RECORDED_BASELINE.productCount);
  assert.deepEqual(
    PRODUCTS.map((p) => [p.id, p.price, p.weight]),
    [
      ['pork-tocino', 62, '230G'],
      ['beef-tapa', 72, '230G'],
      ['skinless-longganisa', 74, '230G'],
      ['pork-bbq', 65, '230G'],
      ['cheezy-ham', 36.5, '230G'],
    ],
  );
  assert.equal(createInitialDemoNotifications().length, 3);
});
