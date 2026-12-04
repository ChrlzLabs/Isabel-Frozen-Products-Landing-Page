import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PRODUCTS, formatWeightGrams } from '../data/products';
import {
  BUNDLE_PACK_SIZE,
  addProductToBundleSlots,
  computeAutofillProductIds,
  computeBundleGlowDiameterPx,
  computeBundleSubtotalCentavos,
  computeBundleWeightGrams,
  countSelectedForProduct,
  createEmptyBundleSlots,
  getFilledBundleProductIds,
  getRemainingSlotCount,
  isBundleComplete,
  removeProductFromBundleSlot,
  summarizeBundleComponents,
} from './bundle-math';
import {
  addBundleToCart,
  addProductToCart,
  computeCartBadgeCount,
  computeCartGrandTotalCentavos,
  computeEntrySubtotalCentavos,
  computeEntryUnitCentavos,
  decreaseEntryQuantity,
  formatCentavosPHP,
  increaseEntryQuantity,
  parseStoredCart,
  removeCartEntry,
} from './cart-store';

describe('Part 04 Bundle Builder Pricing & Cart Accuracy', () => {
  it('passes all 9 mandatory Part 04 PHP pricing checks exactly in integer centavos', () => {
    // 1. Empty bundle -> ₱0.00
    const emptySlots = createEmptyBundleSlots();
    assert.equal(formatCentavosPHP(computeBundleSubtotalCentavos(emptySlots)), '₱0.00');

    // 2. Pork Tocino only -> ₱62.00
    assert.equal(
      formatCentavosPHP(computeBundleSubtotalCentavos(['pork-tocino', null, null])),
      '₱62.00',
    );

    // 3. Pork Tocino + Beef Tapa -> ₱134.00
    assert.equal(
      formatCentavosPHP(
        computeBundleSubtotalCentavos(['pork-tocino', 'beef-tapa', null]),
      ),
      '₱134.00',
    );

    // 4. Pork Tocino + Beef Tapa + Skinless Longganisa -> ₱208.00
    const default3Pack = ['pork-tocino', 'beef-tapa', 'skinless-longganisa'];
    assert.equal(
      formatCentavosPHP(computeBundleSubtotalCentavos(default3Pack)),
      '₱208.00',
    );

    // 5. Pork Tocino + Pork BBQ + Cheezy Ham -> ₱163.50
    assert.equal(
      formatCentavosPHP(
        computeBundleSubtotalCentavos(['pork-tocino', 'pork-bbq', 'cheezy-ham']),
      ),
      '₱163.50',
    );

    // 6. Three Cheezy Ham -> ₱109.50
    assert.equal(
      formatCentavosPHP(
        computeBundleSubtotalCentavos(['cheezy-ham', 'cheezy-ham', 'cheezy-ham']),
      ),
      '₱109.50',
    );

    // 7. Three Skinless Longganisa -> ₱222.00
    assert.equal(
      formatCentavosPHP(
        computeBundleSubtotalCentavos([
          'skinless-longganisa',
          'skinless-longganisa',
          'skinless-longganisa',
        ]),
      ),
      '₱222.00',
    );

    // 8. Two default ₱208.00 bundles in cart -> ₱416.00
    const cartWithOneBundle = addBundleToCart([], default3Pack);
    assert.equal(cartWithOneBundle.added, true);
    const cartWithTwoBundles = addBundleToCart(
      cartWithOneBundle.entries,
      default3Pack,
    );
    assert.equal(cartWithTwoBundles.entries.length, 1);
    assert.equal(cartWithTwoBundles.entries[0].quantity, 2);
    assert.equal(
      formatCentavosPHP(computeCartGrandTotalCentavos(cartWithTwoBundles.entries)),
      '₱416.00',
    );

    // 9. One default ₱208.00 bundle + one individual Pork Tocino (₱62.00) -> ₱270.00
    const mixedCart = addProductToCart(cartWithOneBundle.entries, 'pork-tocino', 1);
    assert.equal(
      formatCentavosPHP(computeCartGrandTotalCentavos(mixedCart)),
      '₱270.00',
    );
    assert.equal(computeCartBadgeCount(mixedCart), 2);
  });

  it('computes bundle net weight dynamically from registry weights (3 × 230G = 690G)', () => {
    assert.equal(formatWeightGrams(computeBundleWeightGrams([null, null, null])), '0G');
    assert.equal(
      formatWeightGrams(computeBundleWeightGrams(['pork-tocino', null, null])),
      '230G',
    );
    assert.equal(
      formatWeightGrams(
        computeBundleWeightGrams(['pork-tocino', 'beef-tapa', 'cheezy-ham']),
      ),
      '690G',
    );

    // Verify zero hardcoded 690G by passing custom-weight registry fixture
    const customRegistry = [
      { ...PRODUCTS[0], weight: '250G' },
      { ...PRODUCTS[1], weight: '300G' },
      { ...PRODUCTS[2], weight: '0.5KG' },
    ];
    assert.equal(
      formatWeightGrams(
        computeBundleWeightGrams(
          ['pork-tocino', 'beef-tapa', 'skinless-longganisa'],
          customRegistry,
        ),
      ),
      '1050G',
    );
  });

  it('enforces slot management, duplicates, removal, and 3-pack capacity limit', () => {
    let slots = createEmptyBundleSlots();
    assert.equal(isBundleComplete(slots), false);
    assert.equal(getRemainingSlotCount(slots), 3);

    // Fill 3 slots with duplicates allowed
    const r1 = addProductToBundleSlots(slots, 'cheezy-ham');
    assert.equal(r1.added, true);
    assert.equal(r1.placedSlotIndex, 0);
    slots = r1.slots;

    const r2 = addProductToBundleSlots(slots, 'cheezy-ham');
    assert.equal(r2.added, true);
    assert.equal(r2.placedSlotIndex, 1);
    slots = r2.slots;

    const r3 = addProductToBundleSlots(slots, 'pork-bbq');
    assert.equal(r3.added, true);
    assert.equal(r3.placedSlotIndex, 2);
    slots = r3.slots;

    assert.equal(isBundleComplete(slots), true);
    assert.equal(getRemainingSlotCount(slots), 0);
    assert.equal(countSelectedForProduct(slots, 'cheezy-ham'), 2);
    assert.equal(countSelectedForProduct(slots, 'pork-bbq'), 1);

    // 4th addition must be blocked
    const r4 = addProductToBundleSlots(slots, 'beef-tapa');
    assert.equal(r4.added, false);
    assert.equal(r4.placedSlotIndex, null);
    assert.deepEqual(r4.slots, slots);

    // Remove slot 1 and verify new item lands in freed slot 1
    slots = removeProductFromBundleSlot(slots, 1);
    assert.equal(isBundleComplete(slots), false);
    assert.equal(getRemainingSlotCount(slots), 1);

    const r5 = addProductToBundleSlots(slots, 'beef-tapa');
    assert.equal(r5.added, true);
    assert.equal(r5.placedSlotIndex, 1);
    assert.deepEqual(getFilledBundleProductIds(r5.slots), [
      'cheezy-ham',
      'beef-tapa',
      'pork-bbq',
    ]);
  });

  it('prevents incomplete or invalid bundles from being added to cart and counts 1 bundle as 1 badge unit', () => {
    assert.equal(addBundleToCart([], []).added, false);
    assert.equal(addBundleToCart([], ['pork-tocino']).added, false);
    assert.equal(addBundleToCart([], ['pork-tocino', 'beef-tapa']).added, false);
    assert.equal(
      addBundleToCart([], [
        'pork-tocino',
        'beef-tapa',
        'pork-bbq',
        'cheezy-ham',
      ]).added,
      false,
    );
    assert.equal(
      addBundleToCart([], ['pork-tocino', 'beef-tapa', 'unknown-id']).added,
      false,
    );

    const added = addBundleToCart([], [
      'pork-tocino',
      'beef-tapa',
      'skinless-longganisa',
    ]);
    assert.equal(added.added, true);
    assert.equal(computeCartBadgeCount(added.entries), 1);
    assert.equal(computeEntryUnitCentavos(added.entries[0]), 20800);
    assert.equal(computeEntrySubtotalCentavos(added.entries[0]), 20800);

    // Increment, decrement, remove bundle
    const inc = increaseEntryQuantity(added.entries, added.entries[0].id);
    assert.equal(computeCartBadgeCount(inc), 2);
    assert.equal(computeEntrySubtotalCentavos(inc[0]), 41600);

    const dec = decreaseEntryQuantity(inc, inc[0].id);
    assert.equal(computeCartBadgeCount(dec), 1);

    const removed = removeCartEntry(dec, dec[0].id);
    assert.equal(removed.length, 0);
    assert.equal(computeCartBadgeCount(removed), 0);
  });

  it('validates LocalStorage bundles strictly (3 valid IDs) while preserving backward-compatible product records', () => {
    const raw = JSON.stringify([
      { id: 'product:pork-tocino', kind: 'product', productId: 'pork-tocino', quantity: 2 },
      {
        id: 'bundle:valid',
        kind: 'bundle',
        productIds: ['cheezy-ham', 'cheezy-ham', 'cheezy-ham'],
        quantity: 1,
      },
      // Malformed/incomplete bundles that MUST be rejected
      {
        id: 'bundle:too-few',
        kind: 'bundle',
        productIds: ['pork-tocino', 'beef-tapa'],
        quantity: 1,
      },
      {
        id: 'bundle:too-many',
        kind: 'bundle',
        productIds: ['pork-tocino', 'beef-tapa', 'pork-bbq', 'cheezy-ham'],
        quantity: 1,
      },
      {
        id: 'bundle:unknown-prod',
        kind: 'bundle',
        productIds: ['pork-tocino', 'beef-tapa', 'non-existent'],
        quantity: 1,
      },
      {
        id: 'bundle:bad-qty',
        kind: 'bundle',
        productIds: ['pork-tocino', 'beef-tapa', 'pork-bbq'],
        quantity: 0,
      },
    ]);

    const parsed = parseStoredCart(raw);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].kind, 'product');
    assert.equal(parsed[1].kind, 'bundle');
    if (parsed[1].kind === 'bundle') {
      assert.equal(parsed[1].productIds.length, BUNDLE_PACK_SIZE);
    }
    // 2 × ₱62.00 + 1 × ₱109.50 = ₱233.50
    assert.equal(formatCentavosPHP(computeCartGrandTotalCentavos(parsed)), '₱233.50');
    assert.equal(computeCartBadgeCount(parsed), 3);
  });

  it('computes initial autofill selections dynamically starting from active hero product', () => {
    assert.deepEqual(computeAutofillProductIds('pork-tocino', PRODUCTS), [
      'pork-tocino',
      'beef-tapa',
      'skinless-longganisa',
    ]);
    assert.deepEqual(computeAutofillProductIds('pork-bbq', PRODUCTS), [
      'pork-bbq',
      'cheezy-ham',
      'pork-tocino',
    ]);
    assert.deepEqual(computeAutofillProductIds('cheezy-ham', PRODUCTS), [
      'cheezy-ham',
      'pork-tocino',
      'beef-tapa',
    ]);
  });

  it('summarizes duplicate bundle components and bounds radial glow dimensions cleanly', () => {
    const dupSummary = summarizeBundleComponents([
      'cheezy-ham',
      'pork-tocino',
      'cheezy-ham',
    ]);
    assert.equal(dupSummary.length, 2);
    assert.equal(dupSummary[0].product.id, 'cheezy-ham');
    assert.equal(dupSummary[0].count, 2);
    assert.equal(dupSummary[1].product.id, 'pork-tocino');
    assert.equal(dupSummary[1].count, 1);

    // Mobile glow <= 360px; desktop ~600w at 1440px
    assert.ok(computeBundleGlowDiameterPx(320, true) <= 360);
    assert.ok(computeBundleGlowDiameterPx(390, true) <= 360);
    assert.equal(computeBundleGlowDiameterPx(1440, false), 600);
  });
});
