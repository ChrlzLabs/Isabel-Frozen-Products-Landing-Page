import {
  PRODUCTS,
  parseWeightGrams,
  type Product,
} from '../data/products';

export const BUNDLE_PACK_SIZE = 3;
export const BUNDLE_AUTOFILL_DELAYS_MS = [250, 410, 570] as const;
export const BUNDLE_ADDED_FEEDBACK_MS = 1600;
export const BUNDLE_FLIGHT_STAGGER_MS = 120;
export const BUNDLE_GLOW_DURATION_MS = 600;
export const BUNDLE_SLOT_ANIM_DURATION_MS = 550;

/**
 * Relative visual anchor positions inside the bundle display stage (percent).
 * Slot 1 (top center): 50.2% / 37%
 * Slot 2 (bottom left): 34.8% / 59.3%
 * Slot 3 (bottom right): 64.8% / 59.3%
 */
export const BUNDLE_SLOT_POSITIONS = [
  { slotIndex: 0, leftPct: 50.2, topPct: 37.0, label: 'Slot 1' },
  { slotIndex: 1, leftPct: 34.8, topPct: 59.3, label: 'Slot 2' },
  { slotIndex: 2, leftPct: 64.8, topPct: 59.3, label: 'Slot 3' },
] as const;

export type BundleSlots = [string | null, string | null, string | null];

export interface BundleComponentSummary {
  product: Product;
  count: number;
}

export function createEmptyBundleSlots(): BundleSlots {
  return [null, null, null];
}

/** Add a valid eligible product into the first empty bundle slot (duplicates allowed, max 3). */
export function addProductToBundleSlots(
  slots: readonly (string | null)[],
  productId: string,
  eligibleCatalog: readonly Product[] = PRODUCTS,
): { slots: BundleSlots; placedSlotIndex: number | null; added: boolean } {
  const normalized: BundleSlots = [
    slots[0] ?? null,
    slots[1] ?? null,
    slots[2] ?? null,
  ];
  const isEligible = eligibleCatalog.some((p) => p.id === productId);
  if (!isEligible) {
    return { slots: normalized, placedSlotIndex: null, added: false };
  }

  const emptyIdx = normalized.findIndex((id) => id === null);
  if (emptyIdx === -1) {
    return { slots: normalized, placedSlotIndex: null, added: false };
  }

  const next: BundleSlots = [...normalized] as BundleSlots;
  next[emptyIdx] = productId;
  return { slots: next, placedSlotIndex: emptyIdx, added: true };
}

/** Clear a single bundle slot by index (0..2). */
export function removeProductFromBundleSlot(
  slots: readonly (string | null)[],
  slotIndex: number,
): BundleSlots {
  const next: BundleSlots = [
    slots[0] ?? null,
    slots[1] ?? null,
    slots[2] ?? null,
  ];
  if (slotIndex >= 0 && slotIndex < BUNDLE_PACK_SIZE) {
    next[slotIndex] = null;
  }
  return next;
}

/** Extract non-null product IDs from the 3 bundle slots in slot order. */
export function getFilledBundleProductIds(
  slots: readonly (string | null)[],
): string[] {
  return slots
    .slice(0, BUNDLE_PACK_SIZE)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
}

/** Count how many slots currently contain a given product ID. */
export function countSelectedForProduct(
  slots: readonly (string | null)[],
  productId: string,
): number {
  let count = 0;
  for (let i = 0; i < BUNDLE_PACK_SIZE; i++) {
    if (slots[i] === productId) count += 1;
  }
  return count;
}

export function isBundleComplete(slots: readonly (string | null)[]): boolean {
  return getFilledBundleProductIds(slots).length === BUNDLE_PACK_SIZE;
}

export function getRemainingSlotCount(slots: readonly (string | null)[]): number {
  return Math.max(0, BUNDLE_PACK_SIZE - getFilledBundleProductIds(slots).length);
}

/**
 * Compute exact bundle subtotal in integer centavos strictly from registry prices.
 * No hidden discounts or hardcoded values.
 */
export function computeBundleSubtotalCentavos(
  productIds: readonly (string | null)[],
  registry: readonly Product[] = PRODUCTS,
): number {
  let total = 0;
  for (const pid of productIds) {
    if (!pid) continue;
    const product = registry.find((p) => p.id === pid);
    if (product) {
      total += Math.round(product.price * 100);
    }
  }
  return total;
}

/** Compute dynamic total bundle weight in integer grams from registry product data. */
export function computeBundleWeightGrams(
  productIds: readonly (string | null)[],
  registry: readonly Product[] = PRODUCTS,
): number {
  let grams = 0;
  for (const pid of productIds) {
    if (!pid) continue;
    const product = registry.find((p) => p.id === pid);
    if (product) {
      grams += parseWeightGrams(product.weight);
    }
  }
  return grams;
}

/**
 * Compute the 3 initial autofill product IDs starting from the active hero product
 * and wrapping dynamically across eligible catalog products.
 * Returns empty array if zero eligible products exist.
 */
export function computeAutofillProductIds(
  activeProductId: string | null | undefined,
  eligibleProducts: readonly Product[] = PRODUCTS,
): string[] {
  const count = eligibleProducts.length;
  if (count === 0) return [];

  const foundIdx = activeProductId
    ? eligibleProducts.findIndex((p) => p.id === activeProductId)
    : -1;
  const startIdx = foundIdx >= 0 ? foundIdx : 0;

  const result: string[] = [];
  for (let offset = 0; offset < BUNDLE_PACK_SIZE; offset++) {
    const prod = eligibleProducts[(startIdx + offset) % count];
    result.push(prod.id);
  }
  return result;
}

/**
 * Group bundle component products preserving first-seen selection order
 * so duplicates render concisely (e.g. "3× CHEEZY HAM" or "2× PORK TOCINO, 1× BEEF TAPA").
 */
export function summarizeBundleComponents(
  productIds: readonly string[],
  registry: readonly Product[] = PRODUCTS,
): BundleComponentSummary[] {
  const map = new Map<string, BundleComponentSummary>();
  for (const pid of productIds) {
    const product = registry.find((p) => p.id === pid);
    if (!product) continue;
    const existing = map.get(pid);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(pid, { product, count: 1 });
    }
  }
  return Array.from(map.values());
}

/**
 * Deterministic composition-normalized bundle cart entry ID.
 * Identical 3-pack combinations merge cleanly into a single cart line with incremented quantity.
 */
export function makeBundleEntryId(productIds: readonly string[]): string {
  const sorted = [...productIds].sort();
  return `bundle:${sorted.join('+')}`;
}

/**
 * Compute radial glow diameter for Section 04:
 * - Desktop: ~600w where w = vw / 1440 (clamped conservatively for very wide/small screens)
 * - Mobile (<= 820px): <= 360px
 */
export function computeBundleGlowDiameterPx(
  vw: number,
  isMobile: boolean,
): number {
  const safeVw = Math.max(320, vw);
  if (isMobile) {
    return Math.round(Math.min(360, safeVw * 0.88));
  }
  const w = safeVw / 1440;
  return Math.round(Math.max(380, Math.min(760, 600 * w)));
}

/**
 * Dynamic desktop column count for Section 03 Shop grid.
 * Preserves 5 columns for the 5 official products while wrapping cleanly for larger catalogs.
 */
export function computeShopDesktopColumns(productCount: number): number {
  if (productCount <= 0) return 1;
  return Math.min(5, productCount);
}
