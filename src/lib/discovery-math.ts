import { clamp } from './carousel-math';
import { formatPHP, type Product } from '../data/products';

export const DISCOVERY_ROTATION_MS_PER_180 = 720;
export const DISCOVERY_Z_TILT_DEG = 14;
export const DISCOVERY_Z_TILT_RAD = (DISCOVERY_Z_TILT_DEG * Math.PI) / 180;
export const PARTICLE_COUNT = 20;

export interface DiscoveryScrollMetrics {
  /** Normalized scroll progress through the 500vh discovery section [0..1] */
  p: number;
  /** Active discovery step index (0..3) */
  step: 0 | 1 | 2 | 3;
  /** Final 24% particle storm progress [0..1] */
  q: number;
  /** Hero-to-discovery entry transition progress [0..1] */
  p1: number;
  /** True while discovery section overlaps the viewport */
  isIntersecting: boolean;
  /** Exit progress once discovery bottom rises above viewport bottom [0..1] */
  exitProgress: number;
}

export interface DiscoveryStepContent {
  stepIndex: 0 | 1 | 2 | 3;
  numberLabel: string;
  headline: string;
  caption: string;
  targetRotYDeg: number;
  showsBackLabel: boolean;
  scrollTargetP: number;
}

/** Sine ease-in-out: -(cos(πt) - 1) / 2 */
export function sineEaseInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return (1 - Math.cos(Math.PI * x)) / 2;
}

/**
 * Compute exact Part 02 scroll-driven progression metrics:
 * p  = clamp(-sectionTop / (sectionHeight - viewportHeight), 0, 1)
 * step = floor(min(p, 0.759) / 0.19)
 * q  = clamp((p - 0.76) / 0.24, 0, 1)
 * p1 = clamp(1 - discoverySectionTop / viewportHeight, 0, 1)
 */
export function computeDiscoveryMetrics(
  sectionTop: number,
  sectionHeight: number,
  viewportHeight: number,
): DiscoveryScrollMetrics {
  const vh = Math.max(1, viewportHeight);
  const scrollableDistance = Math.max(1, sectionHeight - vh);
  const p = clamp(-sectionTop / scrollableDistance, 0, 1);
  const rawStep = Math.floor(Math.min(p, 0.759) / 0.19);
  const step = clamp(rawStep, 0, 3) as 0 | 1 | 2 | 3;
  const q = clamp((p - 0.76) / 0.24, 0, 1);
  const p1 = clamp(1 - sectionTop / vh, 0, 1);

  const sectionBottom = sectionTop + sectionHeight;
  const isIntersecting = sectionTop < vh && sectionBottom > 0;
  const exitProgress = clamp((vh - sectionBottom) / (vh * 0.42), 0, 1);

  return { p, step, q, p1, isIntersecting, exitProgress };
}

/**
 * Other hero carousel products fade out as discovery enters:
 * opacity *= 1 - clamp(1.6 * p1, 0, 1)
 */
export function computeOtherCarouselFade(p1: number): number {
  return 1 - clamp(1.6 * p1, 0, 1);
}

/** Four official discovery steps bound to the live active product registry */
export function getDiscoverySteps(product: Product): DiscoveryStepContent[] {
  return [
    {
      stepIndex: 0,
      numberLabel: '01',
      headline: 'DISCOVER ISABEL',
      caption: 'Explore our featured frozen products.',
      targetRotYDeg: 0,
      showsBackLabel: false,
      scrollTargetP: 0.04,
    },
    {
      stepIndex: 1,
      numberLabel: '02',
      headline: 'EVERY DETAIL',
      caption: 'Take a closer look at the original product label.',
      targetRotYDeg: 180,
      showsBackLabel: true,
      scrollTargetP: 0.24,
    },
    {
      stepIndex: 2,
      numberLabel: '03',
      headline: 'YOUR NEXT MEAL',
      caption: 'Choose an Isabel favorite for your next meal.',
      targetRotYDeg: 360,
      showsBackLabel: false,
      scrollTargetP: 0.43,
    },
    {
      stepIndex: 3,
      numberLabel: '04',
      headline: product.name,
      caption: `${product.weight} · ${formatPHP(product.price)}`,
      targetRotYDeg: 720,
      showsBackLabel: false,
      scrollTargetP: 0.63,
    },
  ];
}

export function getStepTargetRotationRad(step: 0 | 1 | 2 | 3): number {
  const deg = step === 0 ? 0 : step === 1 ? 180 : step === 2 ? 360 : 720;
  return (deg * Math.PI) / 180;
}

/** Duration: 720ms per 180-degree rotation (minimum 260ms for tiny partial reversals) */
export function computeRotationTweenDurationMs(
  fromRad: number,
  toRad: number,
): number {
  const deltaRad = Math.abs(toRad - fromRad);
  if (deltaRad < 1e-4) return 0;
  const halfTurns = deltaRad / Math.PI;
  return Math.max(260, Math.round(halfTurns * DISCOVERY_ROTATION_MS_PER_180));
}

/**
 * Deterministic PRNG (Mulberry32) so particle directions, phases, and sizes
 * are stable and reproducible across renders.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ParticleSeed {
  id: number;
  angle: number; // radians
  phase: number; // 0..1
  sizeFactor: number; // 0.7..1.4
  spinDeg: number; // initial rotation + drift
  spinDir: number;
  useActiveProduct: true;
}

export interface ParticleFrameState {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  rotationDeg: number;
  visible: boolean;
}

/**
 * Generate 20 seeded particle descriptors.
 * 100% (20/20) use the active product's cutout asset exclusively (no mixing).
 */
export function createSeededParticles(count = PARTICLE_COUNT): ParticleSeed[] {
  const rand = mulberry32(20260402);
  const particles: ParticleSeed[] = [];

  for (let i = 0; i < count; i++) {
    // Evenly distributed angular ring with seeded organic jitter
    const baseAngle = (i / count) * Math.PI * 2;
    const jitter = (rand() - 0.5) * ((Math.PI * 2) / count) * 0.65;
    const angle = baseAngle + jitter;
    const phase = rand() * 0.92;
    const sizeFactor = 0.7 + rand() * 0.7; // [0.7, 1.4]
    const spinDeg = (rand() - 0.5) * 44;
    const spinDir = rand() > 0.5 ? 1 : -1;

    particles.push({
      id: i,
      angle,
      phase,
      sizeFactor,
      spinDeg,
      spinDir,
      useActiveProduct: true,
    });
  }

  return particles;
}

/**
 * Evaluate exact Part 02 particle storm kinematics:
 * s       = clamp((q - 0.45 * phase) / 0.55, 0, 1)
 * R       = 0.55 * hypot(vw, vh)
 * radius  = (0.06 + s^1.5 * 0.95) * R
 * x       = centerX + cos(angle) * radius
 * y       = centerY + sin(angle) * radius * 0.8
 * scale   = (0.2 + 1.7 * s) * sizeFactor
 * opacity = sin(π * s) * clamp(5 * q, 0, 1) * clamp(6 * (1 - q), 0, 1)
 */
export function evaluateParticleFrame(
  seed: ParticleSeed,
  q: number,
  vw: number,
  vh: number,
): ParticleFrameState {
  if (q <= 0 || q >= 1) {
    return { x: vw / 2, y: vh / 2, scale: 0, opacity: 0, rotationDeg: 0, visible: false };
  }

  const s = clamp((q - 0.45 * seed.phase) / 0.55, 0, 1);
  const R = 0.55 * Math.hypot(vw, vh);
  const radius = (0.06 + Math.pow(s, 1.5) * 0.95) * R;
  const centerX = vw / 2;
  const centerY = vh / 2;
  const x = centerX + Math.cos(seed.angle) * radius;
  const y = centerY + Math.sin(seed.angle) * radius * 0.8;
  const scale = (0.2 + 1.7 * s) * seed.sizeFactor;
  const opacity =
    Math.sin(Math.PI * s) * clamp(5 * q, 0, 1) * clamp(6 * (1 - q), 0, 1);
  const rotationDeg = seed.spinDeg + seed.spinDir * s * 65;

  return {
    x,
    y,
    scale,
    opacity,
    rotationDeg,
    visible: opacity > 0.008,
  };
}

/**
 * Restrained desktop smooth scroll step:
 * current += (target - current) * (1 - exp(-deltaTime / 120))
 * Stops within 0.5px of target.
 */
export function stepSmoothScroll(
  current: number,
  target: number,
  deltaTimeMs: number,
): { next: number; settled: boolean } {
  const diff = target - current;
  if (Math.abs(diff) <= 0.5) {
    return { next: target, settled: true };
  }
  const dt = Math.max(0, Math.min(64, deltaTimeMs));
  const factor = 1 - Math.exp(-dt / 120);
  const next = current + diff * factor;
  if (Math.abs(target - next) <= 0.5) {
    return { next: target, settled: true };
  }
  return { next, settled: false };
}
