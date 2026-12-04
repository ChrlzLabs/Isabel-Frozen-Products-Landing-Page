import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/products';
import {
  CART_STORAGE_KEY,
  addProductToCart,
  clearCart,
  computeCartBadgeCount,
  computeCartGrandTotalCentavos,
  computeEntrySubtotalCentavos,
  decreaseEntryQuantity,
  formatCentavosPHP,
  increaseEntryQuantity,
  loadCartFromStorage,
  makeProductEntryId,
  parseStoredCart,
  removeCartEntry,
  saveCartToStorage,
  type CartEntry,
} from './cart-store';

test('six mandatory Part 03 pricing checks compute exact integer centavos and PHP formatting', () => {
  // 1. Empty cart = ₱0.00
  const empty = clearCart();
  assert.equal(computeCartGrandTotalCentavos(empty), 0);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(empty)), '₱0.00');
  assert.equal(computeCartBadgeCount(empty), 0);

  // 2. 1 Pork Tocino = ₱62.00
  const oneTocino = addProductToCart([], 'pork-tocino', 1);
  assert.equal(computeCartGrandTotalCentavos(oneTocino), 6200);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(oneTocino)), '₱62.00');

  // 3. 2 Pork Tocino = ₱124.00
  const twoTocino = addProductToCart(oneTocino, 'pork-tocino', 1);
  assert.equal(computeCartGrandTotalCentavos(twoTocino), 12400);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(twoTocino)), '₱124.00');

  // 4. Beef Tapa + Cheezy Ham = ₱108.50
  let tapaAndHam = addProductToCart([], 'beef-tapa', 1);
  tapaAndHam = addProductToCart(tapaAndHam, 'cheezy-ham', 1);
  assert.equal(computeCartGrandTotalCentavos(tapaAndHam), 10850);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(tapaAndHam)), '₱108.50');

  // 5. 2 Cheezy Ham = ₱73.00
  const twoHam = addProductToCart([], 'cheezy-ham', 2);
  assert.equal(computeCartGrandTotalCentavos(twoHam), 7300);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(twoHam)), '₱73.00');

  // 6. One of every featured product = ₱309.50 (62 + 72 + 74 + 65 + 36.50)
  let allFive: CartEntry[] = [];
  for (const product of PRODUCTS) {
    allFive = addProductToCart(allFive, product.id, 1);
  }
  assert.equal(computeCartGrandTotalCentavos(allFive), 30950);
  assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(allFive)), '₱309.50');
  assert.equal(computeCartBadgeCount(allFive), PRODUCTS.length);
});

test('cart quantity controls, line subtotals, removal, and future bundle badge counting work cleanly', () => {
  let cart = addProductToCart([], 'pork-bbq', 1);
  const bbqId = makeProductEntryId('pork-bbq');

  cart = increaseEntryQuantity(cart, bbqId);
  assert.equal(cart[0].quantity, 2);
  assert.equal(computeEntrySubtotalCentavos(cart[0]), 13000);
  assert.equal(computeCartBadgeCount(cart), 2);

  cart = decreaseEntryQuantity(cart, bbqId);
  assert.equal(cart[0].quantity, 1);
  assert.equal(computeEntrySubtotalCentavos(cart[0]), 6500);

  // Decreasing from 1 removes entry
  cart = decreaseEntryQuantity(cart, bbqId);
  assert.equal(cart.length, 0);

  // Explicit removal leaves other entries intact
  let multi = addProductToCart([], 'pork-tocino', 1);
  multi = addProductToCart(multi, 'skinless-longganisa', 2);
  multi = removeCartEntry(multi, makeProductEntryId('pork-tocino'));
  assert.equal(multi.length, 1);
  assert.equal(computeCartGrandTotalCentavos(multi), 14800);

  // Unknown product ID is ignored safely
  const unchanged = addProductToCart(multi, 'nonexistent-item', 1);
  assert.equal(unchanged.length, 1);

  // Future bundle entry counts as 1 cart unit per bundle quantity
  const withBundle: CartEntry[] = [
    ...multi,
    {
      id: 'bundle:starter',
      kind: 'bundle',
      productIds: ['pork-tocino', 'cheezy-ham'],
      quantity: 2,
    },
  ];
  assert.equal(computeCartBadgeCount(withBundle), 4); // 2 longganisa + 2 bundle units
  assert.equal(computeEntrySubtotalCentavos(withBundle[1]), (6200 + 3650) * 2);
});

test('LocalStorage persistence validates corrupted JSON, unknown product IDs, invalid quantities, and storage failures', () => {
  assert.deepEqual(parseStoredCart(null), []);
  assert.deepEqual(parseStoredCart('{bad json'), []);
  assert.deepEqual(parseStoredCart('{"not":"an array"}'), []);

  const dirtyPayload = JSON.stringify([
    { id: 'product:pork-tocino', kind: 'product', productId: 'pork-tocino', quantity: 2 },
    { id: 'product:pork-tocino', kind: 'product', productId: 'pork-tocino', quantity: 1 }, // duplicate merged
    { id: 'product:unknown', kind: 'product', productId: 'mystery-meat', quantity: 3 }, // unknown dropped
    { id: 'product:beef-tapa', kind: 'product', productId: 'beef-tapa', quantity: -2 }, // negative dropped
    { id: 'product:pork-bbq', kind: 'product', productId: 'pork-bbq', quantity: 1.5 }, // non-integer dropped
    { id: 'product:cheezy-ham', kind: 'product', productId: 'cheezy-ham', quantity: 0 }, // zero dropped
    { id: 'product:skinless-longganisa', kind: 'product', productId: 'skinless-longganisa', quantity: 1 },
  ]);

  const sanitized = parseStoredCart(dirtyPayload);
  assert.equal(sanitized.length, 2);
  assert.deepEqual(sanitized[0], {
    id: 'product:pork-tocino',
    kind: 'product',
    productId: 'pork-tocino',
    quantity: 3,
  });
  assert.equal(sanitized[1].kind, 'product');
  assert.equal(sanitized[1].quantity, 1);

  // Mock Storage round-trip
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  assert.equal(saveCartToStorage(sanitized, mockStorage), true);
  assert.ok(mem.has(CART_STORAGE_KEY));
  const restored = loadCartFromStorage(mockStorage);
  assert.deepEqual(restored, sanitized);

  // Throwing / unavailable storage does not crash
  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.deepEqual(loadCartFromStorage(throwingStorage), []);
  assert.equal(saveCartToStorage(sanitized, throwingStorage), false);
});
