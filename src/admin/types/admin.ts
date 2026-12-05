export type AdminTheme = 'dark' | 'light';

export type AdminModuleStatus =
  | 'foundation'
  | 'planned'
  | 'in-progress'
  | 'completed';

export type AdminNavigationGroupId =
  | 'general'
  | 'product-management'
  | 'visual-studio'
  | 'website-management'
  | 'system';

export type AdminIconName =
  | 'layout-dashboard'
  | 'package'
  | 'star'
  | 'image'
  | 'layers'
  | 'box'
  | 'palette'
  | 'sparkles'
  | 'file-text'
  | 'monitor'
  | 'history'
  | 'settings';

export type AdminRouteId =
  | 'dashboard'
  | 'products'
  | 'featured-products'
  | 'assets'
  | 'bundles'
  | 'studio-packaging'
  | 'studio-colors'
  | 'studio-motion'
  | 'content'
  | 'preview'
  | 'history'
  | 'settings';

export interface AdminNavigationItem {
  id: AdminRouteId;
  order: number;
  number: string;
  label: string;
  shortLabel: string;
  path: string;
  groupId: AdminNavigationGroupId;
  icon: AdminIconName;
  description: string;
  status: AdminModuleStatus;
  plannedStep: string;
  plannedStepNumber: number;
  searchKeywords: readonly string[];
  upcomingCapabilities: readonly string[];
}

export interface AdminNavigationGroup {
  id: AdminNavigationGroupId;
  label: string;
  order: number;
  items: readonly AdminNavigationItem[];
}

export interface Phase02RoadmapStep {
  stepNumber: number;
  stepCode: string;
  title: string;
  routePath: string | null;
  status: 'current' | 'planned';
  summary: string;
}

export interface DemoAdminSession {
  version: 1;
  authenticated: true;
  email: string;
  displayName: string;
  role: string;
  rememberSession: boolean;
  signedInAt: string;
  environment: 'demonstration';
}

export interface AdminPreferences {
  version: 1;
  theme: AdminTheme;
  sidebarCollapsed: boolean;
}

export interface DemoNotification {
  id: string;
  title: string;
  message: string;
  category: 'foundation' | 'baseline' | 'roadmap';
  timestampLabel: string;
  read: boolean;
}

export interface AdminEnvironment {
  mode: 'demonstration';
  phaseLabel: string;
  stepLabel: string;
  referenceId: string;
  masterPlanId: string;
  isProductionAuth: false;
}

export interface DraftConfigurationMetadata {
  schemaVersion: number;
  lastModifiedAt: string | null;
  modifiedBy: string | null;
  hasUnsavedDrafts: boolean;
  targetModules: readonly AdminRouteId[];
}

export interface AdminToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}
