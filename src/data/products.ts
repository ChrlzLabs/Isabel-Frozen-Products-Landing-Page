export const ASSET_BASE =
  'https://raw.githubusercontent.com/ChrlzLabs/ISABEL-FROZEN-WEBSITE/main/assets/';

export const LOCAL_ASSET_BASE = '/assets/';

export const OFFICIAL_LOGO_URL = `${ASSET_BASE}isabel-logo.webp`;
export const LOCAL_LOGO_URL = `${LOCAL_ASSET_BASE}isabel-logo.webp`;

export type PackagingStyle = 'vacuum-flat' | 'vacuum-contoured' | 'flexible-pillow';

export interface ProductGeometryProfile {
  puffAmount?: number;
  thickness?: number;
}

export interface ProductSeed {
  id: string;
  name: string;
  weight: string;
  price: number;
  number: string;
  packagingStyle: PackagingStyle;
  /** Puff deformation in [0.025, 0.10] tuned to the real packaging silhouette */
  puffAmount: number;
  /** Physical pack half-thickness in normalized mesh width units */
  thickness: number;
  /** Short culinary subtitle for accessible descriptions */
  tagline: string;
  /** Optional catalog scalability flags (default true / sequential for official products) */
  featured?: boolean;
  active?: boolean;
  bundleEligible?: boolean;
  sortOrder?: number;
  geometryProfile?: ProductGeometryProfile;
}

export interface Product extends ProductSeed {
  frontImage: string;
  backImage: string;
  cutoutImage: string;
  localFrontImage: string;
  localBackImage: string;
  localCutoutImage: string;
  themeColor: string | null;
}

export const PRODUCT_SEEDS: ProductSeed[] = [
  {
    id: 'pork-tocino',
    name: 'PORK TOCINO',
    weight: '230G',
    price: 62.0,
    number: '01',
    packagingStyle: 'vacuum-contoured',
    puffAmount: 0.056,
    thickness: 0.038,
    tagline: 'Sweet-cured tender pork slices, vacuum sealed fresh.',
    featured: true,
    active: true,
    bundleEligible: true,
    sortOrder: 1,
  },
  {
    id: 'beef-tapa',
    name: 'BEEF TAPA',
    weight: '230G',
    price: 72.0,
    number: '02',
    packagingStyle: 'vacuum-contoured',
    puffAmount: 0.052,
    thickness: 0.036,
    tagline: 'Savory garlic-soy marinated beef strips.',
    featured: true,
    active: true,
    bundleEligible: true,
    sortOrder: 2,
  },
  {
    id: 'skinless-longganisa',
    name: 'SKINLESS LONGGANISA',
    weight: '230G',
    price: 74.0,
    number: '03',
    packagingStyle: 'flexible-pillow',
    puffAmount: 0.088,
    thickness: 0.054,
    tagline: 'Plump, spiced Filipino skinless pork sausages.',
    featured: true,
    active: true,
    bundleEligible: true,
    sortOrder: 3,
  },
  {
    id: 'pork-bbq',
    name: 'PORK BBQ',
    weight: '230G',
    price: 65.0,
    number: '04',
    packagingStyle: 'vacuum-contoured',
    puffAmount: 0.058,
    thickness: 0.04,
    tagline: 'Smoky sweet marinated pork cuts ready for the grill.',
    featured: true,
    active: true,
    bundleEligible: true,
    sortOrder: 4,
  },
  {
    id: 'cheezy-ham',
    name: 'CHEEZY HAM',
    weight: '230G',
    price: 36.5,
    number: '05',
    packagingStyle: 'vacuum-flat',
    puffAmount: 0.032,
    thickness: 0.026,
    tagline: 'Savory sliced ham studded with creamy cheese cubes.',
    featured: true,
    active: true,
    bundleEligible: true,
    sortOrder: 5,
  },
];

export const PRODUCTS: Product[] = PRODUCT_SEEDS.map((product) => ({
  ...product,
  frontImage: `${ASSET_BASE}${product.id}-front.webp`,
  backImage: `${ASSET_BASE}${product.id}-back.webp`,
  cutoutImage: `${ASSET_BASE}${product.id}-cutout.webp`,
  localFrontImage: `${LOCAL_ASSET_BASE}${product.id}-front.webp`,
  localBackImage: `${LOCAL_ASSET_BASE}${product.id}-back.webp`,
  localCutoutImage: `${LOCAL_ASSET_BASE}${product.id}-cutout.webp`,
  themeColor: null,
}));

export const DEFAULT_PRODUCT_INDEX = 0;

/** Return active catalog products ordered stably by optional sortOrder */
export function getActiveProducts(
  catalog: readonly Product[] = PRODUCTS,
): Product[] {
  return catalog
    .map((product, idx) => ({ product, idx }))
    .filter(({ product }) => product.active !== false)
    .sort((a, b) => {
      const orderA = a.product.sortOrder ?? a.idx + 1;
      const orderB = b.product.sortOrder ?? b.idx + 1;
      return orderA !== orderB ? orderA - orderB : a.idx - b.idx;
    })
    .map(({ product }) => product);
}

/** Return active featured products for hero/intro spotlights */
export function getFeaturedProducts(
  catalog: readonly Product[] = PRODUCTS,
): Product[] {
  return getActiveProducts(catalog).filter((p) => p.featured !== false);
}

/** Return active products eligible for the 3-pack bundle builder */
export function getBundleEligibleProducts(
  catalog: readonly Product[] = PRODUCTS,
): Product[] {
  return getActiveProducts(catalog).filter((p) => p.bundleEligible !== false);
}

/** Parse product weight string (e.g. "230G", "1.5KG") into integer grams */
export function parseWeightGrams(weightLabel: string): number {
  if (!weightLabel || typeof weightLabel !== 'string') return 0;
  const trimmed = weightLabel.trim();
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(kg|g)$/i);
  if (!match) return 0;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value) || value < 0) return 0;
  const unit = match[2].toLowerCase();
  return unit === 'kg' ? Math.round(value * 1000) : Math.round(value);
}

/** Format integer grams consistently (e.g. 690 -> "690G") */
export function formatWeightGrams(grams: number): string {
  const safe = Number.isFinite(grams) ? Math.max(0, Math.round(grams)) : 0;
  return `${safe}G`;
}

/** Format zero-padded product counter scaling cleanly beyond 9 or 99 products */
export function formatProductCounter(index: number, total: number): string {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeIndex = Math.max(0, Math.floor(index));
  const digits = Math.max(2, String(safeTotal).length);
  return String(safeIndex + 1).padStart(digits, '0');
}

export interface SectionAnchor {
  id: 'flavors' | 'inside' | 'shop' | 'range';
  href: string;
  label: string;
}

export const SECTION_ANCHORS: SectionAnchor[] = [
  { id: 'flavors', href: '#flavors', label: 'Products' },
  { id: 'inside', href: '#inside', label: 'Discover' },
  { id: 'shop', href: '#shop', label: 'Shop' },
  { id: 'range', href: '#range', label: 'Build a Pack' },
];

/** Format currency strictly in Philippine Pesos with two decimal places. */
export function formatPHP(amount: number): string {
  return `₱${amount.toFixed(2)}`;
}
