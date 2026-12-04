import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCHOR_C_DEPTH_Z,
  POKE_DURATION_MS,
  computeAnchorCVisibility,
  computeCardTilt,
  computeContainedPackagingRect,
  computeNearestFullTurnRad,
  computePerspectiveCompensatedHeight,
  computeShopTransitionP3,
  evaluatePokeSquash,
} from './shop-math';

test('p3 discovery-to-shop formula matches clamp((vh - shopTop) / (0.7 * vh), 0, 1)', () => {
  const vh = 1000;
  assert.equal(computeShopTransitionP3(1200, vh), 0);
  assert.equal(computeShopTransitionP3(1000, vh), 0);
  assert.ok(Math.abs(computeShopTransitionP3(650, vh) - 0.5) < 1e-6);
  assert.equal(computeShopTransitionP3(300, vh), 1);
  assert.equal(computeShopTransitionP3(-200, vh), 1);
});

test('contained packaging rect preserves portrait and landscape proportions cleanly', () => {
  const box = { left: 100, top: 200, width: 200, height: 220 };

  // Portrait pouch (heightRatio = 1.42) is height-constrained
  const portrait = computeContainedPackagingRect(box, 1.42);
  assert.ok(Math.abs(portrait.height - 220) < 1e-6);
  assert.ok(Math.abs(portrait.width - 220 / 1.42) < 1e-6);
  assert.ok(Math.abs(portrait.left + portrait.width / 2 - 200) < 1e-6);

  // Landscape pack (heightRatio = 0.60, e.g. Cheezy Ham) is width-constrained
  const landscape = computeContainedPackagingRect(box, 0.6);
  assert.ok(Math.abs(landscape.width - 200) < 1e-6);
  assert.ok(Math.abs(landscape.height - 120) < 1e-6);
  assert.ok(Math.abs(landscape.top + landscape.height / 2 - 310) < 1e-6);
});

test('perspective compensation, nearest full turn, hover tilt, poke squash, and visibility clipping behave accurately', () => {
  // Perspective compensation at depthZ = 30
  const comp = computePerspectiveCompensatedHeight(200, ANCHOR_C_DEPTH_Z, 1200);
  assert.ok(Math.abs(comp - 200 * (1170 / 1200)) < 1e-6);

  // Nearest full turn continuity
  assert.equal(computeNearestFullTurnRad(0), 0);
  assert.ok(Math.abs(computeNearestFullTurnRad(Math.PI * 8) - Math.PI * 8) < 1e-6);
  assert.ok(Math.abs(computeNearestFullTurnRad(Math.PI * 7.6) - Math.PI * 8) < 1e-6);

  // Card hover tilt: rotateX(-pointerY * 12°), rotateY(pointerX * 12°)
  const tilt = computeCardTilt(1, -1);
  assert.equal(tilt.rotXDeg, 12);
  assert.equal(tilt.rotYDeg, 12);
  const zeroTilt = computeCardTilt(0, 0);
  assert.equal(zeroTilt.rotXDeg, 0);
  assert.equal(zeroTilt.rotYDeg, 0);

  // Poke squash exact 0%, 30%, 60%, 100% keyframes
  assert.deepEqual(evaluatePokeSquash(0), { scaleX: 1, scaleY: 1, active: true });
  const at30 = evaluatePokeSquash(POKE_DURATION_MS * 0.3);
  assert.ok(Math.abs(at30.scaleX - 1.06) < 1e-6);
  assert.ok(Math.abs(at30.scaleY - 0.93) < 1e-6);
  const at60 = evaluatePokeSquash(POKE_DURATION_MS * 0.6);
  assert.ok(Math.abs(at60.scaleX - 0.97) < 1e-6);
  assert.ok(Math.abs(at60.scaleY - 1.04) < 1e-6);
  assert.deepEqual(evaluatePokeSquash(POKE_DURATION_MS), {
    scaleX: 1,
    scaleY: 1,
    active: false,
  });

  // Visibility clipping hides card scrolled outside mobile strip or above viewport
  const fullVis = computeAnchorCVisibility(
    { left: 100, top: 200, width: 160, height: 200 },
    { left: 0, right: 390, top: 0, bottom: 900 },
    844,
  );
  assert.equal(fullVis.visible, true);
  assert.equal(fullVis.opacity, 1);

  const offStrip = computeAnchorCVisibility(
    { left: -140, top: 200, width: 160, height: 200 },
    { left: 0, right: 390, top: 0, bottom: 900 },
    844,
  );
  assert.equal(offStrip.visible, false);
  assert.equal(offStrip.opacity, 0);
});
