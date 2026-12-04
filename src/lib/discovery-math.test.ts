import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDiscoveryMetrics,
  computeOtherCarouselFade,
  computeRotationTweenDurationMs,
  createSeededParticles,
  evaluateParticleFrame,
  getDiscoverySteps,
  getStepTargetRotationRad,
  sineEaseInOut,
  stepSmoothScroll,
} from './discovery-math';
import { screenToWorldXY } from '../three/travelling-controller';
import { PRODUCTS } from '../data/products';

test('discovery scroll formulas match exact p, step, q, and p1 definitions', () => {
  const vh = 900;
  const sectionHeight = 4500; // 500vh

  // Before discovery enters viewport
  const before = computeDiscoveryMetrics(vh, sectionHeight, vh);
  assert.equal(before.p, 0);
  assert.equal(before.step, 0);
  assert.equal(before.q, 0);
  assert.equal(before.p1, 0);
  assert.equal(before.isIntersecting, false);

  // Halfway entering discovery from hero
  const entering = computeDiscoveryMetrics(vh / 2, sectionHeight, vh);
  assert.equal(entering.p1, 0.5);
  assert.equal(entering.p, 0);
  assert.equal(entering.isIntersecting, true);

  // Step boundaries: 0 -> [0, 0.19), 1 -> [0.19, 0.38), 2 -> [0.38, 0.57), 3 -> [0.57, 0.76+)
  const scrollable = sectionHeight - vh; // 3600
  assert.equal(computeDiscoveryMetrics(-0.10 * scrollable, sectionHeight, vh).step, 0);
  assert.equal(computeDiscoveryMetrics(-0.20 * scrollable, sectionHeight, vh).step, 1);
  assert.equal(computeDiscoveryMetrics(-0.40 * scrollable, sectionHeight, vh).step, 2);
  assert.equal(computeDiscoveryMetrics(-0.65 * scrollable, sectionHeight, vh).step, 3);
  assert.equal(computeDiscoveryMetrics(-0.90 * scrollable, sectionHeight, vh).step, 3);

  // Final 24% storm q = clamp((p - 0.76) / 0.24, 0, 1)
  assert.equal(computeDiscoveryMetrics(-0.76 * scrollable, sectionHeight, vh).q, 0);
  const midStorm = computeDiscoveryMetrics(-0.88 * scrollable, sectionHeight, vh);
  assert.ok(Math.abs(midStorm.q - 0.5) < 1e-6);
  assert.equal(computeDiscoveryMetrics(-1.0 * scrollable, sectionHeight, vh).q, 1);
});

test('other hero carousel products fade using 1 - clamp(1.6 * p1, 0, 1)', () => {
  assert.equal(computeOtherCarouselFade(0), 1);
  assert.ok(Math.abs(computeOtherCarouselFade(0.25) - 0.6) < 1e-6);
  assert.equal(computeOtherCarouselFade(0.625), 0);
  assert.equal(computeOtherCarouselFade(1), 0);
});

test('discovery steps use real product registry values and exact rotation tweens', () => {
  const tocinoSteps = getDiscoverySteps(PRODUCTS[0]);
  assert.equal(tocinoSteps.length, 4);
  assert.equal(tocinoSteps[0].headline, 'DISCOVER ISABEL');
  assert.equal(tocinoSteps[1].headline, 'EVERY DETAIL');
  assert.equal(tocinoSteps[1].targetRotYDeg, 180);
  assert.equal(tocinoSteps[1].showsBackLabel, true);
  assert.equal(tocinoSteps[2].headline, 'YOUR NEXT MEAL');
  assert.equal(tocinoSteps[2].targetRotYDeg, 360);
  assert.equal(tocinoSteps[3].headline, 'PORK TOCINO');
  assert.equal(tocinoSteps[3].caption, '230G · ₱62.00');
  assert.equal(tocinoSteps[3].targetRotYDeg, 720);

  // Sine ease-in-out
  assert.equal(sineEaseInOut(0), 0);
  assert.ok(Math.abs(sineEaseInOut(0.5) - 0.5) < 1e-6);
  assert.equal(sineEaseInOut(1), 1);

  // 720ms per 180 deg rotation
  assert.equal(
    computeRotationTweenDurationMs(getStepTargetRotationRad(0), getStepTargetRotationRad(1)),
    720,
  );
  assert.equal(
    computeRotationTweenDurationMs(getStepTargetRotationRad(2), getStepTargetRotationRad(3)),
    1440,
  );
  assert.equal(
    computeRotationTweenDurationMs(getStepTargetRotationRad(3), getStepTargetRotationRad(2)),
    1440,
  );
});

test('20-particle storm uses 100% active product cutouts, [0.7..1.4] sizes, and disappears at q=0 and q=1', () => {
  const particles = createSeededParticles(20);
  assert.equal(particles.length, 20);
  const activeCount = particles.filter((p) => p.useActiveProduct).length;
  assert.equal(activeCount, 20); // 100% active product cutouts only

  for (const p of particles) {
    assert.ok(p.sizeFactor >= 0.7 && p.sizeFactor <= 1.4);
    assert.equal(evaluateParticleFrame(p, 0, 1440, 900).opacity, 0);
    assert.equal(evaluateParticleFrame(p, 1, 1440, 900).opacity, 0);
  }

  // Mid-storm has visible outward particles
  const midFrames = particles.map((p) => evaluateParticleFrame(p, 0.55, 1440, 900));
  const visibleCount = midFrames.filter((f) => f.visible).length;
  assert.ok(visibleCount >= 14);
});

test('screen-to-world mapping and desktop smooth scroll convergence work accurately', () => {
  const center = screenToWorldXY(720, 450, 1440, 900);
  assert.equal(center.worldX, 0);
  assert.equal(center.worldY, 0);

  const topLeft = screenToWorldXY(0, 0, 1440, 900);
  assert.equal(topLeft.worldX, -720);
  assert.equal(topLeft.worldY, 450);

  // Smooth scroll converges monotonically and settles within 0.5px
  let y = 0;
  let settled = false;
  for (let i = 0; i < 120; i++) {
    const res = stepSmoothScroll(y, 1000, 16);
    y = res.next;
    settled = res.settled;
    if (settled) break;
  }
  assert.equal(settled, true);
  assert.equal(y, 1000);
});
