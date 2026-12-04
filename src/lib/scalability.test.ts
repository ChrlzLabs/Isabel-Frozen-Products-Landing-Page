import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRODUCTS,
  formatProductCounter,
  formatWeightGrams,
  getActiveProducts,
  getBundleEligibleProducts,
  getFeaturedProducts,
  type Product,
} from '../data/products';
import { wrapProductIndex } from './carousel-math';
import { deriveThemeFromRgb, hexToRgb } from './color-extraction';
import {
  addProductToBundleSlots,
  computeAutofillProductIds,
  computeBundleSubtotalCentavos,
  computeBundleWeightGrams,
  computeShopDesktopColumns,
  createEmptyBundleSlots,
} from './bundle-math';
import {
  addBundleToCart,
  addProductToCart,
  computeCartGrandTotalCentavos,
  formatCentavosPHP,
} from './cart-store';

/**
 * Create an isolated synthetic catalog fixture for scalability tests ONLY.
 * Never mutates the live 5 official Isabel products in src/data/products.ts.
 */
function buildMockCatalog(count: number): Product[] {
  const list: Product[] = [];
  for (let i = 0; i < count; i++) {
    const id = `fixture-item-${i + 1}`;
    list.push({
      id,
      name: `ISABEL FIXTURE ${i + 1}`,
      weight: '230G',
      price: 50 + (i % 7) * 5.5,
      number: formatProductCounter(i, count),
      packagingStyle: i % 3 === 0 ? 'flexible-pillow' : 'vacuum-contoured',
      puffAmount: 0.055,
      thickness: 0.038,
      tagline: `Test fixture product ${i + 1}`,
      featured: true,
      active: true,
      bundleEligible: true,
      sortOrder: i + 1,
      frontImage: `/assets/pork-tocino-front.webp`,
      backImage: `/assets/pork-tocino-back.webp`,
      cutoutImage: `/assets/pork-tocino-cutout.webp`,
      localFrontImage: `/assets/pork-tocino-front.webp`,
      localBackImage: `/assets/pork-tocino-back.webp`,
      localCutoutImage: `/assets/pork-tocino-cutout.webp`,
      themeColor: null,
    });
  }
  return list;
}

describe('Part 04 Future Product Scalability Fixtures (0, 1, 5, 10, 20 products)', () => {
  it('preserves the live 5 official products untouched', () => {
    assert.equal(PRODUCTS.length, 5);
    assert.deepEqual(
      PRODUCTS.map((p) => p.id),
      [
        'pork-tocino',
        'beef-tapa',
        'skinless-longganisa',
        'pork-bbq',
        'cheezy-ham',
      ],
    );
  });

  it('handles 0 products safely without crashes or NaN outputs', () => {
    const catalog = buildMockCatalog(0);
    assert.equal(getActiveProducts(catalog).length, 0);
    assert.equal(getFeaturedProducts(catalog).length, 0);
    assert.equal(getBundleEligibleProducts(catalog).length, 0);
    assert.equal(computeShopDesktopColumns(catalog.length), 1);
    assert.deepEqual(computeAutofillProductIds(null, catalog), []);
    assert.equal(computeBundleSubtotalCentavos([], catalog), 0);
    assert.equal(computeBundleWeightGrams([], catalog), 0);
    assert.equal(addBundleToCart([], ['pork-tocino', 'beef-tapa', 'pork-bbq'], 1, catalog).added, false);
  });

  it('handles 1 product safely across carousel wrapping, shop grid, and 3-pack autofill', () => {
    const catalog = buildMockCatalog(1);
    assert.equal(wrapProductIndex(-3, catalog.length), 0);
    assert.equal(wrapProductIndex(0, catalog.length), 0);
    assert.equal(wrapProductIndex(7, catalog.length), 0);
    assert.equal(computeShopDesktopColumns(catalog.length), 1);
    assert.equal(formatProductCounter(0, 1), '01');

    // Autofill repeats the single eligible product 3 times cleanly
    const autofill = computeAutofillProductIds(catalog[0].id, catalog);
    assert.deepEqual(autofill, [catalog[0].id, catalog[0].id, catalog[0].id]);
    assert.equal(formatWeightGrams(computeBundleWeightGrams(autofill, catalog)), '690G');
  });

  it('handles 5, 10, and 20 product catalogs cleanly without hardcoded 5-product limits', () => {
    for (const count of [5, 10, 20]) {
      const catalog = buildMockCatalog(count);

      // Active/featured/bundle filtering + stable ordering
      assert.equal(getActiveProducts(catalog).length, count);
      assert.equal(getFeaturedProducts(catalog).length, count);
      assert.equal(getBundleEligibleProducts(catalog).length, count);

      // Carousel circular wrapping from both directions
      assert.equal(wrapProductIndex(-1, count), count - 1);
      assert.equal(wrapProductIndex(count, count), 0);
      assert.equal(wrapProductIndex(count + 2, count), 2);

      // Counters stay zero-padded and monotonic
      assert.equal(formatProductCounter(0, count), '01');
      assert.equal(
        formatProductCounter(count - 1, count),
        String(count).padStart(2, '0'),
      );

      // Shop grid caps desktop columns cleanly at 5 so 10 and 20 products wrap into neat rows
      assert.equal(computeShopDesktopColumns(count), 5);

      // Autofill wraps cleanly across last item -> first two items
      const lastId = catalog[count - 1].id;
      const autofill = computeAutofillProductIds(lastId, catalog);
      assert.deepEqual(autofill, [lastId, catalog[0].id, catalog[1].id]);

      // Slot addition + cart total accuracy on N-product registry
      let slots = createEmptyBundleSlots();
      for (const pid of autofill) {
        const res = addProductToBundleSlots(slots, pid, catalog);
        assert.equal(res.added, true);
        slots = res.slots;
      }

      const bundleCart = addBundleToCart([], autofill, 1, catalog);
      assert.equal(bundleCart.added, true);
      const expectedBundleCentavos = computeBundleSubtotalCentavos(autofill, catalog);
      assert.equal(
        computeCartGrandTotalCentavos(bundleCart.entries, catalog),
        expectedBundleCentavos,
      );

      const mixed = addProductToCart(bundleCart.entries, catalog[count - 1].id, 1, catalog);
      assert.equal(
        formatCentavosPHP(computeCartGrandTotalCentavos(mixed, catalog)),
        formatCentavosPHP(
          expectedBundleCentavos + Math.round(catalog[count - 1].price * 100),
        ),
      );
    }
  });

  it('respects active, featured, bundleEligible, and sortOrder overrides cleanly', () => {
    const catalog = buildMockCatalog(10);
    catalog[0].sortOrder = 99;
    catalog[1].active = false;
    catalog[2].featured = false;
    catalog[3].bundleEligible = false;

    const active = getActiveProducts(catalog);
    assert.equal(active.length, 9);
    assert.equal(active[active.length - 1].id, 'fixture-item-1');

    const featured = getFeaturedProducts(catalog);
    assert.equal(featured.length, 8);
    assert.equal(featured.some((p) => p.id === 'fixture-item-3'), false);

    const eligible = getBundleEligibleProducts(catalog);
    assert.equal(eligible.length, 8);
    assert.equal(eligible.some((p) => p.id === 'fixture-item-4'), false);

    // Theme derivation works safely for any new hex color
    const theme = deriveThemeFromRgb('fixture-item-10', hexToRgb('#2B6CB0'), 200, 'extracted');
    assert.equal(theme.primaryHex, '#2B6CB0');
    assert.ok(theme.foregroundHex === '#F8F2EA' || theme.foregroundHex === '#1D1A22');
  });
});
