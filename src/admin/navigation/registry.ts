import type {
  AdminEnvironment,
  AdminNavigationGroup,
  AdminNavigationGroupId,
  AdminNavigationItem,
  Phase02RoadmapStep,
} from '../types/admin';
import { normalizePathname } from '../../router/RouterContext';

export const ADMIN_ENVIRONMENT: AdminEnvironment = {
  mode: 'demonstration',
  phaseLabel: 'Phase 02',
  stepLabel: 'Step 01 — Foundation',
  referenceId: 'ISABEL-3D-GAI-P02-STEP01-v1.0',
  masterPlanId: 'ISABEL-3D-GAI-P02-MPS-v1.0',
  isProductionAuth: false,
};

/**
 * Recorded factual baseline metrics from the accepted Phase 01 public website.
 * These are documented project facts — never fabricated live analytics.
 */
export const PHASE_01_RECORDED_BASELINE = {
  productCount: 5,
  officialAssetCount: 16,
  plannedModuleCount: 12,
  plannedPhase02Steps: 14,
  physicalVerificationPassCount: 26,
  physicalVerificationTotalCount: 26,
  cartStorageKey: 'isabel_frozen_cart_v1',
  acceptedReferences: [
    'ISABEL-3D-GAI-OVERALL-FCR-v1.0',
    'ISABEL-3D-GAI-P01-ACCEPT-v1.0',
    'ISABEL-3D-GAI-P01-PHVR-ADD01-v1.0',
  ] as const,
} as const;

export const ADMIN_NAVIGATION_ITEMS: readonly AdminNavigationItem[] = [
  {
    id: 'dashboard',
    order: 1,
    number: '01',
    label: 'Dashboard Overview',
    shortLabel: 'Dashboard',
    path: '/admin/dashboard',
    groupId: 'general',
    icon: 'layout-dashboard',
    description:
      'Central workspace overview, baseline status summary, and quick entry into planned Phase 02 administration modules.',
    status: 'foundation',
    plannedStep: 'Step 02',
    plannedStepNumber: 2,
    searchKeywords: [
      'home',
      'overview',
      'summary',
      'status',
      'workspace',
      'general',
      'dashboard',
    ],
    upcomingCapabilities: [
      'Catalog completeness indicators across active Isabel products',
      'Draft versus published configuration state cards',
      'Quick jump links to recent module edits and validation alerts',
    ],
  },
  {
    id: 'products',
    order: 2,
    number: '02',
    label: 'Product Management',
    shortLabel: 'Products',
    path: '/admin/products',
    groupId: 'product-management',
    icon: 'package',
    description:
      'Manage product catalog records, pricing in PHP, weights, packaging profiles, active flags, and ordering.',
    status: 'planned',
    plannedStep: 'Step 03',
    plannedStepNumber: 3,
    searchKeywords: [
      'catalog',
      'sku',
      'tocino',
      'tapa',
      'longganisa',
      'bbq',
      'cheezy ham',
      'price',
      'weight',
      'products',
    ],
    upcomingCapabilities: [
      'Structured CRUD drafts for official Isabel Frozen Products entries',
      'PHP price, 230G weight, tagline, and packaging style editors',
      'Active/archived status toggles and catalog sort ordering',
    ],
  },
  {
    id: 'featured-products',
    order: 3,
    number: '03',
    label: 'Featured Product Manager',
    shortLabel: 'Featured',
    path: '/admin/featured-products',
    groupId: 'product-management',
    icon: 'star',
    description:
      'Configure hero carousel spotlight selection, default opening flavor, and featured product sequence.',
    status: 'planned',
    plannedStep: 'Step 04',
    plannedStepNumber: 4,
    searchKeywords: [
      'featured',
      'hero',
      'carousel',
      'spotlight',
      'order',
      'default flavor',
    ],
    upcomingCapabilities: [
      'Hero carousel inclusion and drag-free accessible sequence ordering',
      'Default active product selection for initial storefront load',
      'Intro showcase spotlight configuration',
    ],
  },
  {
    id: 'assets',
    order: 4,
    number: '04',
    label: 'Packaging Asset Manager',
    shortLabel: 'Assets',
    path: '/admin/assets',
    groupId: 'product-management',
    icon: 'image',
    description:
      'Inspect and organize front packaging, back nutrition label, cutout, and official brand logo WebP assets.',
    status: 'planned',
    plannedStep: 'Step 05',
    plannedStepNumber: 5,
    searchKeywords: [
      'assets',
      'webp',
      'images',
      'front',
      'back',
      'cutout',
      'logo',
      'packaging',
      'media',
    ],
    upcomingCapabilities: [
      'Front, back, and active-product cutout asset pairing inspector',
      'Dimension, aspect ratio, and alpha-silhouette readiness checks',
      'Local fallback and official asset URL mapping preview',
    ],
  },
  {
    id: 'bundles',
    order: 5,
    number: '05',
    label: 'Bundle Management',
    shortLabel: 'Bundles',
    path: '/admin/bundles',
    groupId: 'product-management',
    icon: 'layers',
    description:
      'Configure the Build Your Own 3-Pack bundle eligibility rules, pack size constraints, and curated presets.',
    status: 'planned',
    plannedStep: 'Step 09',
    plannedStepNumber: 9,
    searchKeywords: [
      'bundle',
      '3-pack',
      'pack',
      'presets',
      'mix and match',
      'eligibility',
    ],
    upcomingCapabilities: [
      'Per-product bundle eligibility switches and weight total checks',
      'Curated preset packs (e.g. Family Favorites, Breakfast Trio)',
      'Pricing and bundle summary formatting validation',
    ],
  },
  {
    id: 'studio-packaging',
    order: 6,
    number: '06',
    label: '3D Packaging Studio',
    shortLabel: '3D Studio',
    path: '/admin/studio/packaging',
    groupId: 'visual-studio',
    icon: 'box',
    description:
      'Inspect calibrated 3D packaging silhouette parameters, puff profiles, and seam thickness while preserving Part 02-A and 03-A fidelity.',
    status: 'planned',
    plannedStep: 'Step 06',
    plannedStepNumber: 6,
    searchKeywords: [
      '3d',
      'threejs',
      'geometry',
      'puff',
      'seam',
      'thickness',
      'packaging studio',
      'mesh',
    ],
    upcomingCapabilities: [
      'Per-product thickness and puff parameter tuning within safe geometry bounds',
      'Isolated 3D studio inspection preserving Part 02-A lighting constants',
      'Silhouette seam and depth-to-height ratio compliance verification',
    ],
  },
  {
    id: 'studio-colors',
    order: 7,
    number: '07',
    label: 'Color Theme Manager',
    shortLabel: 'Color Themes',
    path: '/admin/studio/colors',
    groupId: 'visual-studio',
    icon: 'palette',
    description:
      'Manage product-driven color themes, contrast pairs, and radial reveal palette rules.',
    status: 'planned',
    plannedStep: 'Step 07',
    plannedStepNumber: 7,
    searchKeywords: [
      'color',
      'theme',
      'palette',
      'contrast',
      'wcag',
      'radial',
      'extraction',
    ],
    upcomingCapabilities: [
      'Product theme swatch review and measured K-means color overrides',
      'Automatic WCAG foreground/background contrast verification',
      'Radial reveal ring and backdrop token preview',
    ],
  },
  {
    id: 'studio-motion',
    order: 8,
    number: '08',
    label: 'Motion Studio',
    shortLabel: 'Motion',
    path: '/admin/studio/motion',
    groupId: 'visual-studio',
    icon: 'sparkles',
    description:
      'Configure cinematic intro pacing, carousel slide timings, traveller choreography, and reduced-motion fallbacks.',
    status: 'planned',
    plannedStep: 'Step 08',
    plannedStepNumber: 8,
    searchKeywords: [
      'motion',
      'animation',
      'intro',
      'scroll',
      'traveller',
      'reduced motion',
      'timing',
    ],
    upcomingCapabilities: [
      'Cinematic intro duration and skip control configuration',
      'Carousel transition easing and reduced-motion safety presets',
      'Scroll anchor choreography diagnostics for Hero, Discovery, and Shop',
    ],
  },
  {
    id: 'content',
    order: 9,
    number: '09',
    label: 'Website Content Manager',
    shortLabel: 'Content',
    path: '/admin/content',
    groupId: 'website-management',
    icon: 'file-text',
    description:
      'Edit storefront headlines, section copy, navigation labels, and brand footer attribution strings.',
    status: 'planned',
    plannedStep: 'Step 10',
    plannedStepNumber: 10,
    searchKeywords: [
      'content',
      'copy',
      'text',
      'headlines',
      'footer',
      'sections',
      'cms',
    ],
    upcomingCapabilities: [
      'Structured copy fields for Hero, Discovery, Shop, and Bundle sections',
      'Brand footer attribution and metadata copy management',
      'Length and line-wrap safety checks for desktop and mobile viewports',
    ],
  },
  {
    id: 'preview',
    order: 10,
    number: '10',
    label: 'Website Preview',
    shortLabel: 'Preview',
    path: '/admin/preview',
    groupId: 'website-management',
    icon: 'monitor',
    description:
      'Preview draft storefront configurations across desktop, tablet, and mobile viewports before publishing.',
    status: 'planned',
    plannedStep: 'Step 11',
    plannedStepNumber: 11,
    searchKeywords: [
      'preview',
      'storefront',
      'viewport',
      'responsive',
      'draft',
      'publish',
    ],
    upcomingCapabilities: [
      'Multi-viewport storefront preview frame (desktop, tablet, mobile)',
      'Side-by-side draft versus baseline comparison checklist',
      'Direct launch link to live public route',
    ],
  },
  {
    id: 'history',
    order: 11,
    number: '11',
    label: 'Activity & Version History',
    shortLabel: 'History',
    path: '/admin/history',
    groupId: 'system',
    icon: 'history',
    description:
      'Review local configuration snapshots, change timelines, and draft restore points.',
    status: 'planned',
    plannedStep: 'Step 12',
    plannedStepNumber: 12,
    searchKeywords: [
      'activity',
      'version',
      'history',
      'audit',
      'snapshots',
      'rollback',
      'changelog',
    ],
    upcomingCapabilities: [
      'Chronological log of local draft modifications by module',
      'Snapshot export, diff inspection, and one-click local rollback',
      'Baseline reset safety controls with confirmation dialog',
    ],
  },
  {
    id: 'settings',
    order: 12,
    number: '12',
    label: 'Settings & Configuration',
    shortLabel: 'Settings',
    path: '/admin/settings',
    groupId: 'system',
    icon: 'settings',
    description:
      'Manage administrator workspace preferences, local demo storage tools, and JSON import/export.',
    status: 'planned',
    plannedStep: 'Step 13',
    plannedStepNumber: 13,
    searchKeywords: [
      'settings',
      'configuration',
      'preferences',
      'storage',
      'export',
      'import',
      'reset',
    ],
    upcomingCapabilities: [
      'Workspace display, accessibility, and reduced-motion preferences',
      'Local configuration JSON export/import validation',
      'Safe demo storage inspection and reset utilities',
    ],
  },
];

const GROUP_DEFINITIONS: readonly {
  id: AdminNavigationGroupId;
  label: string;
  order: number;
}[] = [
  { id: 'general', label: 'GENERAL', order: 1 },
  { id: 'product-management', label: 'PRODUCT MANAGEMENT', order: 2 },
  { id: 'visual-studio', label: 'VISUAL STUDIO', order: 3 },
  { id: 'website-management', label: 'WEBSITE MANAGEMENT', order: 4 },
  { id: 'system', label: 'SYSTEM', order: 5 },
];

export const ADMIN_NAVIGATION_GROUPS: readonly AdminNavigationGroup[] =
  GROUP_DEFINITIONS.map((group) => ({
    ...group,
    items: ADMIN_NAVIGATION_ITEMS.filter((item) => item.groupId === group.id),
  }));

export const PHASE_02_ROADMAP: readonly Phase02RoadmapStep[] = [
  {
    stepNumber: 1,
    stepCode: 'Step 01',
    title: 'Administrator Foundation, Demo Login & Shared Shell',
    routePath: '/admin/dashboard',
    status: 'current',
    summary:
      'Isolated routing, branded demo login, responsive shell, theme system, reusable UI primitives, and module placeholders.',
  },
  {
    stepNumber: 2,
    stepCode: 'Step 02',
    title: 'Dashboard Overview Workspace',
    routePath: '/admin/dashboard',
    status: 'planned',
    summary:
      'Operational overview cards connected to local draft configuration and baseline readiness.',
  },
  {
    stepNumber: 3,
    stepCode: 'Step 03',
    title: 'Product Management',
    routePath: '/admin/products',
    status: 'planned',
    summary: 'Catalog CRUD workspace for product metadata, pricing, and packaging styles.',
  },
  {
    stepNumber: 4,
    stepCode: 'Step 04',
    title: 'Featured Product Manager',
    routePath: '/admin/featured-products',
    status: 'planned',
    summary: 'Hero carousel spotlight selection and sequence controls.',
  },
  {
    stepNumber: 5,
    stepCode: 'Step 05',
    title: 'Packaging Asset Manager',
    routePath: '/admin/assets',
    status: 'planned',
    summary: 'Front, back, cutout, and logo asset mapping and readiness inspector.',
  },
  {
    stepNumber: 6,
    stepCode: 'Step 06',
    title: '3D Packaging Studio',
    routePath: '/admin/studio/packaging',
    status: 'planned',
    summary: 'Packaging thickness, puff profile, and seam inspection controls.',
  },
  {
    stepNumber: 7,
    stepCode: 'Step 07',
    title: 'Color Theme Manager',
    routePath: '/admin/studio/colors',
    status: 'planned',
    summary: 'Product theme palettes, radial transition accents, and contrast checks.',
  },
  {
    stepNumber: 8,
    stepCode: 'Step 08',
    title: 'Motion Studio',
    routePath: '/admin/studio/motion',
    status: 'planned',
    summary: 'Intro, carousel, scroll anchor pacing, and reduced-motion presets.',
  },
  {
    stepNumber: 9,
    stepCode: 'Step 09',
    title: 'Bundle Management',
    routePath: '/admin/bundles',
    status: 'planned',
    summary: '3-Pack eligibility rules and curated bundle presets.',
  },
  {
    stepNumber: 10,
    stepCode: 'Step 10',
    title: 'Website Content Manager',
    routePath: '/admin/content',
    status: 'planned',
    summary: 'Storefront headings, descriptions, and footer attribution editor.',
  },
  {
    stepNumber: 11,
    stepCode: 'Step 11',
    title: 'Website Preview',
    routePath: '/admin/preview',
    status: 'planned',
    summary: 'Responsive storefront preview mode for local drafts.',
  },
  {
    stepNumber: 12,
    stepCode: 'Step 12',
    title: 'Activity & Version History',
    routePath: '/admin/history',
    status: 'planned',
    summary: 'Local draft timeline, snapshots, and rollback actions.',
  },
  {
    stepNumber: 13,
    stepCode: 'Step 13',
    title: 'Settings & Configuration',
    routePath: '/admin/settings',
    status: 'planned',
    summary: 'Workspace configuration, JSON import/export, and reset tools.',
  },
  {
    stepNumber: 14,
    stepCode: 'Step 14',
    title: 'Integration & Final Validation',
    routePath: null,
    status: 'planned',
    summary: 'End-to-end Phase 02 integration audit and acceptance verification.',
  },
];

export function getNavigationItemByPath(
  pathname: string,
): AdminNavigationItem | undefined {
  const normalized = normalizePathname(pathname);
  return ADMIN_NAVIGATION_ITEMS.find((item) => item.path === normalized);
}

export function getNavigationGroupForItem(
  item: AdminNavigationItem,
): AdminNavigationGroup | undefined {
  return ADMIN_NAVIGATION_GROUPS.find((group) => group.id === item.groupId);
}

export function searchAdminNavigation(
  query: string,
): readonly AdminNavigationItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return ADMIN_NAVIGATION_ITEMS;
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  return ADMIN_NAVIGATION_ITEMS.filter((item) => {
    const haystack = [
      item.number,
      item.label,
      item.shortLabel,
      item.description,
      item.plannedStep,
      item.path,
      ...item.searchKeywords,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}
