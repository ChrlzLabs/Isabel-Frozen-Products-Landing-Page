import { PRODUCTS, type Product } from '../data/products';
import { BUNDLE_PACK_SIZE, makeBundleEntryId } from './bundle-math';

export { BUNDLE_PACK_SIZE };
export const CART_STORAGE_KEY = 'isabel_frozen_cart_v1';
export const MAX_ITEM_QUANTITY = 99;

export type CartEntry =
  | {
      id: string;
      kind: 'product';
      productId: string;
      quantity: number;
    }
  | {
      id: string;
      kind: 'bundle';
      productIds: string[];
      quantity: number;
    };

/** Convert PHP decimal price to exact integer centavos */
export function priceToCentavos(pricePhp: number): number {
  return Math.round(pricePhp * 100);
}

/** Format integer centavos strictly as Philippine Pesos with two decimals */
export function formatCentavosPHP(centavos: number): string {
  const safe = Number.isFinite(centavos) ? Math.max(0, Math.round(centavos)) : 0;
  const pesos = Math.floor(safe / 100);
  const cents = String(safe % 100).padStart(2, '0');
  return `₱${pesos}.${cents}`;
}

/** Look up a product from the centralized registry by ID */
export function getRegistryProductById(
  productId: string,
  registry: readonly Product[] = PRODUCTS,
): Product | undefined {
  return registry.find((p) => p.id === productId);
}

/** Deterministic entry ID for individual products */
export function makeProductEntryId(productId: string): string {
  return `product:${productId}`;
}

/** Add one or more units of a valid registry product to the cart */
export function addProductToCart(
  entries: readonly CartEntry[],
  productId: string,
  delta = 1,
  registry: readonly Product[] = PRODUCTS,
): CartEntry[] {
  if (!getRegistryProductById(productId, registry)) return [...entries];
  const step = Math.max(1, Math.floor(delta));
  const entryId = makeProductEntryId(productId);
  const existingIdx = entries.findIndex(
    (e) => e.kind === 'product' && e.productId === productId,
  );

  if (existingIdx === -1) {
    return [
      ...entries,
      {
        id: entryId,
        kind: 'product',
        productId,
        quantity: Math.min(MAX_ITEM_QUANTITY, step),
      },
    ];
  }

  return entries.map((entry, idx) =>
    idx === existingIdx
      ? {
          ...entry,
          quantity: Math.min(MAX_ITEM_QUANTITY, entry.quantity + step),
        }
      : entry,
  );
}

/**
 * Add a complete custom 3-pack bundle to the cart.
 * Strictly requires exactly 3 valid registry product IDs (duplicates allowed).
 * Identical 3-pack compositions merge cleanly by incrementing bundle quantity.
 */
export function addBundleToCart(
  entries: readonly CartEntry[],
  productIds: readonly string[],
  delta = 1,
  registry: readonly Product[] = PRODUCTS,
): { entries: CartEntry[]; added: boolean } {
  if (!Array.isArray(productIds) || productIds.length !== BUNDLE_PACK_SIZE) {
    return { entries: [...entries], added: false };
  }

  const allValid = productIds.every(
    (pid) => typeof pid === 'string' && Boolean(getRegistryProductById(pid, registry)),
  );
  if (!allValid) {
    return { entries: [...entries], added: false };
  }

  const step = Math.max(1, Math.floor(delta));
  const snapshot = [...productIds];
  const entryId = makeBundleEntryId(snapshot);
  const existingIdx = entries.findIndex(
    (e) => e.kind === 'bundle' && e.id === entryId,
  );

  if (existingIdx === -1) {
    return {
      entries: [
        ...entries,
        {
          id: entryId,
          kind: 'bundle',
          productIds: snapshot,
          quantity: Math.min(MAX_ITEM_QUANTITY, step),
        },
      ],
      added: true,
    };
  }

  return {
    entries: entries.map((entry, idx) =>
      idx === existingIdx
        ? {
            ...entry,
            quantity: Math.min(MAX_ITEM_QUANTITY, entry.quantity + step),
          }
        : entry,
    ),
    added: true,
  };
}

/** Increase quantity of an entry by 1 (clamped to MAX_ITEM_QUANTITY) */
export function increaseEntryQuantity(
  entries: readonly CartEntry[],
  entryId: string,
): CartEntry[] {
  return entries.map((entry) =>
    entry.id === entryId
      ? {
          ...entry,
          quantity: Math.min(MAX_ITEM_QUANTITY, entry.quantity + 1),
        }
      : entry,
  );
}

/** Decrease quantity of an entry by 1; removes the entry when quantity reaches 0 */
export function decreaseEntryQuantity(
  entries: readonly CartEntry[],
  entryId: string,
): CartEntry[] {
  const next: CartEntry[] = [];
  for (const entry of entries) {
    if (entry.id !== entryId) {
      next.push(entry);
      continue;
    }
    const reduced = entry.quantity - 1;
    if (reduced > 0) {
      next.push({ ...entry, quantity: reduced });
    }
  }
  return next;
}

/** Remove a specific entry from the cart */
export function removeCartEntry(
  entries: readonly CartEntry[],
  entryId: string,
): CartEntry[] {
  return entries.filter((entry) => entry.id !== entryId);
}

/** Clear all cart entries */
export function clearCart(): CartEntry[] {
  return [];
}

/** Compute exact unit price in integer centavos from the centralized registry */
export function computeEntryUnitCentavos(
  entry: CartEntry,
  registry: readonly Product[] = PRODUCTS,
): number {
  if (entry.kind === 'product') {
    const product = getRegistryProductById(entry.productId, registry);
    return product ? priceToCentavos(product.price) : 0;
  }

  let sum = 0;
  for (const pid of entry.productIds) {
    const product = getRegistryProductById(pid, registry);
    if (product) sum += priceToCentavos(product.price);
  }
  return sum;
}

/** Compute exact line subtotal in integer centavos */
export function computeEntrySubtotalCentavos(
  entry: CartEntry,
  registry: readonly Product[] = PRODUCTS,
): number {
  return computeEntryUnitCentavos(entry, registry) * Math.max(0, entry.quantity);
}

/** Compute grand total across all cart entries in integer centavos */
export function computeCartGrandTotalCentavos(
  entries: readonly CartEntry[],
  registry: readonly Product[] = PRODUCTS,
): number {
  let total = 0;
  for (const entry of entries) {
    total += computeEntrySubtotalCentavos(entry, registry);
  }
  return total;
}

/**
 * Compute live cart badge quantity:
 * - Individual products count by quantity
 * - Complete 3-pack bundle entries count as 1 cart unit per bundle quantity
 */
export function computeCartBadgeCount(entries: readonly CartEntry[]): number {
  let count = 0;
  for (const entry of entries) {
    count += Math.max(0, Math.floor(entry.quantity));
  }
  return count;
}

/**
 * Validate and sanitize untrusted serialized cart data from LocalStorage.
 * Safely rejects corrupted JSON, unknown product IDs, incomplete/malformed bundles
 * (strictly requiring 3 valid productIds), and invalid quantities, while preserving
 * backward compatibility with existing individual product records.
 */
export function parseStoredCart(
  rawJson: string | null | undefined,
  registry: readonly Product[] = PRODUCTS,
): CartEntry[] {
  if (!rawJson || typeof rawJson !== 'string') return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  const validIds = new Set(registry.map((p) => p.id));
  let result: CartEntry[] = [];

  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const rawQty = record.quantity;
    if (
      typeof rawQty !== 'number' ||
      !Number.isFinite(rawQty) ||
      !Number.isInteger(rawQty) ||
      rawQty <= 0
    ) {
      continue;
    }
    const qty = Math.min(MAX_ITEM_QUANTITY, rawQty);

    if (record.kind === 'product' && typeof record.productId === 'string') {
      if (!validIds.has(record.productId)) continue;
      result = addProductToCart(result, record.productId, qty, registry);
    } else if (
      record.kind === 'bundle' &&
      Array.isArray(record.productIds) &&
      record.productIds.length === BUNDLE_PACK_SIZE &&
      record.productIds.every((pid) => typeof pid === 'string' && validIds.has(pid))
    ) {
      const bundleProductIds = record.productIds as string[];
      const added = addBundleToCart(result, bundleProductIds, qty, registry);
      result = added.entries;
    }
  }

  return result;
}

export function loadCartFromStorage(
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof window !== 'undefined'
    ? (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })()
    : null,
  registry: readonly Product[] = PRODUCTS,
): CartEntry[] {
  if (!storage) return [];
  try {
    return parseStoredCart(storage.getItem(CART_STORAGE_KEY), registry);
  } catch {
    return [];
  }
}

export function saveCartToStorage(
  entries: readonly CartEntry[],
  storage: Pick<Storage, 'setItem'> | null | undefined = typeof window !== 'undefined'
    ? (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })()
    : null,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
