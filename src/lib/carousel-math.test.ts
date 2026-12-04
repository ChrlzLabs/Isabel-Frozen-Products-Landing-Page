import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraParams,
  computeHeroTitleFontSize,
  computeHeroUnit,
  computeMomentumSlots,
  computeRadialRevealMetrics,
  easeCarouselSlide,
  easePackagingEntrance,
  evaluateCarouselSlot,
  wrapProductIndex,
} from './carousel-math';
import { PRODUCTS, formatPHP } from '../data/products';

test('product registry defines all 5 official products and exact PHP formatting', () => {
  assert.equal(PRODUCTS.length, 5);
  assert.equal(PRODUCTS[0].id, 'pork-tocino');
  assert.equal(formatPHP(PRODUCTS[0].price), '₱62.00');
  assert.equal(formatPHP(PRODUCTS[1].price), '₱72.00');
  assert.equal(formatPHP(PRODUCTS[2].price), '₱74.00');
  assert.equal(formatPHP(PRODUCTS[3].price), '₱65.00');
  assert.equal(formatPHP(PRODUCTS[4].price), '₱36.50');
  assert.ok(PRODUCTS[0].frontImage.endsWith('pork-tocino-front.webp'));
  assert.ok(PRODUCTS[4].backImage.endsWith('cheezy-ham-back.webp'));
});

test('camera math ensures 1 world unit equals 1 CSS pixel at z = 0', () => {
  const cam = computeCameraParams(1440, 900);
  assert.equal(cam.distance, 1500);
  assert.equal(cam.near, 10);
  assert.equal(cam.far, 6000);
  const visibleHeightAtZ0 =
    2 * cam.distance * Math.tan((cam.fovDeg * Math.PI) / 360);
  assert.ok(Math.abs(visibleHeightAtZ0 - 900) < 1e-6);

  const smallCam = computeCameraParams(390, 844);
  assert.equal(smallCam.distance, 1000); // clamped minimum
  const largeCam = computeCameraParams(3840, 2160);
  assert.equal(largeCam.distance, 2200); // clamped maximum
});

test('responsive hero unit u switches cleanly at 820px mobile breakpoint', () => {
  assert.equal(computeHeroUnit(1440, 900), 1);
  assert.ok(Math.abs(computeHeroUnit(390, 844) - 390 / 560) < 1e-6);
});

test('carousel arc slot interpolation matches exact table, depth, signs, and outer fade', () => {
  const center = evaluateCarouselSlot(0, 1);
  assert.equal(center.x, 0);
  assert.equal(center.y, 0);
  assert.equal(center.z, 0);
  assert.equal(center.height, 430);
  assert.equal(center.opacity, 1);

  const right1 = evaluateCarouselSlot(1, 1);
  assert.equal(right1.x, 245);
  assert.equal(right1.y, -24);
  assert.equal(right1.z, -34);
  assert.equal(right1.height, 330);

  const left1 = evaluateCarouselSlot(-1, 1);
  assert.equal(left1.x, -245);
  assert.equal(left1.rotZRad, -right1.rotZRad);
  assert.equal(left1.rotYRad, -right1.rotYRad);

  // Fractional midpoint between slot 1 and slot 2
  const mid = evaluateCarouselSlot(1.5, 1);
  assert.equal(mid.x, (245 + 452) / 2);
  assert.equal(mid.height, (330 + 312) / 2);

  // Outer fade between 3.3 and 3.9
  assert.equal(evaluateCarouselSlot(3.2, 1).opacity, 1);
  const fading = evaluateCarouselSlot(3.6, 1).opacity;
  assert.ok(fading > 0.2 && fading < 0.8);
  assert.equal(evaluateCarouselSlot(3.95, 1).opacity, 0);
});

test('infinite wrapping, momentum clamping, easing, and radial reveal metrics behave accurately', () => {
  assert.equal(wrapProductIndex(-1, 5), 4);
  assert.equal(wrapProductIndex(5, 5), 0);
  assert.equal(wrapProductIndex(-6, 5), 4);

  assert.equal(computeMomentumSlots(0.1), 0);
  assert.equal(computeMomentumSlots(-0.6), 1);
  assert.equal(computeMomentumSlots(-1.8), 2);
  assert.equal(computeMomentumSlots(1.8), -2);

  assert.equal(easeCarouselSlide(0), 0);
  assert.equal(easeCarouselSlide(1), 1);
  assert.ok(easeCarouselSlide(0.5) > 0.5);
  assert.equal(easePackagingEntrance(0), 0);
  assert.equal(easePackagingEntrance(1), 1);

  const revealStart = computeRadialRevealMetrics(1440, 900, 0);
  assert.equal(revealStart.radiusPx, 0);
  assert.equal(revealStart.featherPx, 60);

  const revealEnd = computeRadialRevealMetrics(1440, 900, 1);
  const expectedMax = 1.45 * Math.hypot(720, 450);
  assert.ok(Math.abs(revealEnd.radiusPx - expectedMax) < 1e-3);
  assert.ok(Math.abs(revealEnd.featherPx - expectedMax * 0.35) < 1e-3);

  // Long title auto-scales below 96u
  const shortSize = computeHeroTitleFontSize('PORK BBQ', 1440, 1);
  const longSize = computeHeroTitleFontSize('SKINLESS LONGGANISA', 1440, 1);
  assert.equal(shortSize, 96);
  assert.ok(longSize < shortSize && longSize >= 42);
});
