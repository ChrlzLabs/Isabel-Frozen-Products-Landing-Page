export const MOBILE_BREAKPOINT = 820;
export const CAROUSEL_SLIDE_DURATION_MS = 650;
export const ENTRANCE_PACKAGING_DURATION_MS = 1700;
export const FLOAT_PERIOD_MS = 4600;
export const FLOAT_AMPLITUDE_U = 9;
export const AUTOPLAY_INTERVAL_MS = 3200;
export const DRAG_THRESHOLD_PX = 6;
export const RADIAL_REVEAL_START_RATIO = 0.12;
export const RADIAL_REVEAL_DURATION_MS = 420;

export interface CameraParams {
  distance: number;
  fovDeg: number;
  near: number;
  far: number;
  aspect: number;
}

export interface CarouselSlotPose {
  x: number;
  y: number;
  z: number;
  height: number;
  rotZRad: number;
  rotYRad: number;
  opacity: number;
}

interface SlotKeyframe {
  slot: number;
  xU: number;
  yU: number;
  heightU: number;
  rotZDeg: number;
  rotYDeg: number;
}

/** Exact carousel arc settings from specification */
const SLOT_KEYFRAMES: SlotKeyframe[] = [
  { slot: 0, xU: 0, yU: 0, heightU: 430, rotZDeg: 0, rotYDeg: 0 },
  { slot: 1, xU: 245, yU: 24, heightU: 330, rotZDeg: 4, rotYDeg: 16 },
  { slot: 2, xU: 452, yU: 44, heightU: 312, rotZDeg: 8, rotYDeg: 26 },
  { slot: 3, xU: 660, yU: 80, heightU: 296, rotZDeg: 12, rotYDeg: 34 },
  { slot: 4, xU: 860, yU: 118, heightU: 280, rotZDeg: 15, rotYDeg: 40 },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Compute responsive hero scale unit u:
 * - Desktop (> 820px): u = min(vw / 1440, vh / 900)
 * - Mobile (<= 820px): u = min(vw / 560, heroHeight / 980)
 */
export function computeHeroUnit(vw: number, vh: number): number {
  if (vw <= MOBILE_BREAKPOINT) {
    return Math.min(vw / 560, vh / 980);
  }
  return Math.min(vw / 1440, vh / 900);
}

/**
 * Compute global Three.js PerspectiveCamera parameters:
 * D = clamp(1500 * min(vw/1440, vh/900), 1000, 2200)
 * FOV = 2 * atan((vh/2) / D) in degrees
 * At z = 0, 1 world unit equals 1 CSS pixel.
 */
export function computeCameraParams(vw: number, vh: number): CameraParams {
  const safeW = Math.max(1, vw);
  const safeH = Math.max(1, vh);
  const baseScale = Math.min(safeW / 1440, safeH / 900);
  const distance = clamp(1500 * baseScale, 1000, 2200);
  const fovRad = 2 * Math.atan((safeH / 2) / distance);
  const fovDeg = (fovRad * 180) / Math.PI;

  return {
    distance,
    fovDeg,
    near: 10,
    far: 4 * distance,
    aspect: safeW / safeH,
  };
}

/**
 * Interpolate carousel arc pose for any signed fractional slot offset k.
 * Positive k = right side of carousel; negative k = left side.
 * Depth = -abs(k) * 34u.
 * Outer opacity fades smoothly between |k| = 3.3 and |k| = 3.9.
 * Note: Three.js +Y is upward, so downward arc drop from center uses -yU * u.
 */
export function evaluateCarouselSlot(k: number, u: number): CarouselSlotPose {
  const sign = k >= 0 ? 1 : -1;
  const absK = Math.abs(k);

  let xU: number;
  let yU: number;
  let heightU: number;
  let rotZDeg: number;
  let rotYDeg: number;

  if (absK >= 4) {
    const extra = absK - 4;
    const prev = SLOT_KEYFRAMES[3];
    const last = SLOT_KEYFRAMES[4];
    xU = last.xU + (last.xU - prev.xU) * extra;
    yU = last.yU + (last.yU - prev.yU) * extra;
    heightU = Math.max(220, last.heightU + (last.heightU - prev.heightU) * extra);
    rotZDeg = last.rotZDeg + (last.rotZDeg - prev.rotZDeg) * extra;
    rotYDeg = last.rotYDeg + (last.rotYDeg - prev.rotYDeg) * extra;
  } else {
    const i0 = Math.floor(absK);
    const i1 = Math.min(4, i0 + 1);
    const frac = absK - i0;
    const a = SLOT_KEYFRAMES[i0];
    const b = SLOT_KEYFRAMES[i1];
    xU = lerp(a.xU, b.xU, frac);
    yU = lerp(a.yU, b.yU, frac);
    heightU = lerp(a.heightU, b.heightU, frac);
    rotZDeg = lerp(a.rotZDeg, b.rotZDeg, frac);
    rotYDeg = lerp(a.rotYDeg, b.rotYDeg, frac);
  }

  const opacity = 1 - smoothstep(3.3, 3.9, absK);
  const degToRad = Math.PI / 180;

  return {
    x: xU === 0 ? 0 : sign * xU * u,
    // Positive Y drop in CSS translates to negative Y in Three.js world space
    y: yU === 0 ? 0 : -yU * u,
    z: absK === 0 ? 0 : -absK * 34 * u,
    height: heightU * u,
    // Outer packs tilt subtly outward along the curved arc and turn inward toward center
    rotZRad: rotZDeg === 0 ? 0 : -sign * rotZDeg * degToRad,
    rotYRad: rotYDeg === 0 ? 0 : -sign * rotYDeg * degToRad,
    opacity,
  };
}

/** Infinite circular modulo wrapping for any integer or floating index */
export function wrapProductIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((Math.round(index) % count) + count) % count;
}

/**
 * Compute extra momentum slots (-2..+2) based on horizontal pointer release velocity (px/ms).
 * Dragging left (negative velocity) advances forward (+slots).
 */
export function computeMomentumSlots(velocityPxPerMs: number): number {
  const speed = Math.abs(velocityPxPerMs);
  if (speed < 0.35) return 0;
  const dir = velocityPxPerMs < 0 ? 1 : -1;
  if (speed >= 1.15) return dir * 2;
  return dir * 1;
}

/**
 * Evaluate a 1D cubic-bezier easing curve y(t) for x in [0, 1].
 */
export function evaluateCubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number,
): number {
  const clamped = clamp(x, 0, 1);
  if (clamped === 0 || clamped === 1) return clamped;

  const sampleCurve = (a1: number, a2: number, t: number) =>
    ((1 - 3 * a2 + 3 * a1) * t + (3 * a2 - 6 * a1)) * t * t + 3 * a1 * t;
  const sampleDerivative = (a1: number, a2: number, t: number) =>
    (3 * (1 - 3 * a2 + 3 * a1) * t + 2 * (3 * a2 - 6 * a1)) * t + 3 * a1;

  let t = clamped;
  for (let i = 0; i < 6; i++) {
    const err = sampleCurve(x1, x2, t) - clamped;
    if (Math.abs(err) < 1e-5) break;
    const deriv = sampleDerivative(x1, x2, t);
    if (Math.abs(deriv) < 1e-6) break;
    t = clamp(t - err / deriv, 0, 1);
  }
  return sampleCurve(y1, y2, t);
}

/** Main slide easing: cubic-bezier(.25, .75, .2, 1) */
export function easeCarouselSlide(t: number): number {
  return evaluateCubicBezier(0.25, 0.75, 0.2, 1, t);
}

/** Main packaging entrance easing: cubic-bezier(.16, 1, .3, 1) */
export function easePackagingEntrance(t: number): number {
  return evaluateCubicBezier(0.16, 1, 0.3, 1, t);
}

/**
 * Compute radial reveal radius & feather for feathered circular mask:
 * Maximum radius = 1.45 * distance from center to farthest corner
 * Feather = max(60px, radius * 0.35)
 */
export function computeRadialRevealMetrics(
  vw: number,
  vh: number,
  progress: number,
): { radiusPx: number; featherPx: number; maxRadiusPx: number } {
  const halfW = Math.max(1, vw) / 2;
  const halfH = Math.max(1, vh) / 2;
  const farthestCorner = Math.hypot(halfW, halfH);
  const maxRadiusPx = 1.45 * farthestCorner;
  const eased = evaluateCubicBezier(0.22, 0.8, 0.24, 1, clamp(progress, 0, 1));
  const radiusPx = maxRadiusPx * eased;
  const featherPx = Math.max(60, radiusPx * 0.35);
  return { radiusPx, featherPx, maxRadiusPx };
}

/**
 * Compute hero display title font size in px (max 96u on desktop),
 * automatically scaling down long product names (e.g. SKINLESS LONGGANISA)
 * so they never clip on desktop or mobile viewports.
 */
export function computeHeroTitleFontSize(
  name: string,
  vw: number,
  u: number,
): number {
  const isMobile = vw <= MOBILE_BREAKPOINT;
  const maxFont = isMobile ? Math.min(54, 72 * u) : 96 * u;
  const longestWord = name
    .split(/\s+/)
    .reduce((max, word) => Math.max(max, word.length), 1);

  // Archivo Black average glyph width is ~0.72em
  const availableWidth = isMobile ? vw * 0.88 : Math.min(vw * 0.86, 1280 * u);
  const fullLineEstimate = name.length * 0.7 * maxFont;
  const longestWordEstimate = longestWord * 0.74 * maxFont;

  let size = maxFont;
  if (fullLineEstimate > availableWidth) {
    size = Math.min(size, availableWidth / (name.length * 0.7));
  }
  if (longestWordEstimate > availableWidth) {
    size = Math.min(size, availableWidth / (longestWord * 0.74));
  }

  return Math.max(isMobile ? 28 : 42, Math.round(size));
}
