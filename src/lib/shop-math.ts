import { clamp } from './carousel-math';

export const POKE_DURATION_MS = 500;
export const ANCHOR_C_DEPTH_Z = 30;
export const ANCHOR_C_SHADOW_FACTOR = 0.7;
export const CARD_MAX_TILT_DEG = 12;

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Compute exact Part 03 discovery-to-shop transition progress:
 * p3 = clamp((viewportHeight - shopSectionTop) / (0.7 * viewportHeight), 0, 1)
 */
export function computeShopTransitionP3(
  shopSectionTop: number,
  viewportHeight: number,
): number {
  const vh = Math.max(1, viewportHeight);
  return clamp((vh - shopSectionTop) / (0.7 * vh), 0, 1);
}

/**
 * Compute the exact visible packaging rectangle inside a container box
 * using object-fit: contain semantics and the actual packaging aspect ratio
 * (heightRatio = visibleHeight / visibleWidth).
 */
export function computeContainedPackagingRect(
  container: BoxRect,
  heightRatio: number,
): BoxRect {
  const safeRatio = Math.max(0.2, heightRatio);
  const safeW = Math.max(1, container.width);
  const safeH = Math.max(1, container.height);

  // object-fit: contain — fit largest rectangle with h/w = safeRatio inside safeW × safeH
  let visW = safeW;
  let visH = visW * safeRatio;
  if (visH > safeH) {
    visH = safeH;
    visW = visH / safeRatio;
  }

  return {
    left: container.left + (safeW - visW) / 2,
    top: container.top + (safeH - visH) / 2,
    width: visW,
    height: visH,
  };
}

/**
 * Perspective scale compensation so a 3D mesh positioned at z = depthZ in front of z = 0
 * projects to the exact target screen height in CSS pixels.
 * At z = 0, 1 world unit === 1 CSS pixel; at z = depthZ, apparent scale is camZ / (camZ - depthZ),
 * so world height must be scaled by (camZ - depthZ) / camZ.
 */
export function computePerspectiveCompensatedHeight(
  targetScreenHeightPx: number,
  depthZ: number,
  cameraDistance: number,
): number {
  const safeCamZ = Math.max(100, cameraDistance);
  const factor = clamp((safeCamZ - depthZ) / safeCamZ, 0.5, 1.5);
  return targetScreenHeightPx * factor;
}

/**
 * Find the nearest continuous full 360° (2π) multiple to the current Y rotation
 * so the traveller settles cleanly front-facing without snapping backwards.
 */
export function computeNearestFullTurnRad(currentRotYRad: number): number {
  const fullTurn = Math.PI * 2;
  const turns = Math.round(currentRotYRad / fullTurn);
  const result = turns * fullTurn;
  return result === 0 ? 0 : result;
}

/**
 * Evaluate the 500ms product poke squash keyframes:
 * - 0%   (0ms):   scale(1.00, 1.00)
 * - 30%  (150ms): scale(1.06, 0.93)
 * - 60%  (300ms): scale(0.97, 1.04)
 * - 100% (500ms): scale(1.00, 1.00)
 */
export function evaluatePokeSquash(elapsedMs: number): {
  scaleX: number;
  scaleY: number;
  active: boolean;
} {
  if (elapsedMs < 0 || elapsedMs >= POKE_DURATION_MS) {
    return { scaleX: 1, scaleY: 1, active: false };
  }

  const t = elapsedMs / POKE_DURATION_MS;
  const smooth = (u: number) => u * u * (3 - 2 * u);

  if (t <= 0.3) {
    const k = smooth(t / 0.3);
    return {
      scaleX: 1 + (1.06 - 1) * k,
      scaleY: 1 + (0.93 - 1) * k,
      active: true,
    };
  }
  if (t <= 0.6) {
    const k = smooth((t - 0.3) / 0.3);
    return {
      scaleX: 1.06 + (0.97 - 1.06) * k,
      scaleY: 0.93 + (1.04 - 0.93) * k,
      active: true,
    };
  }
  const k = smooth((t - 0.6) / 0.4);
  return {
    scaleX: 0.97 + (1 - 0.97) * k,
    scaleY: 1.04 + (1 - 1.04) * k,
    active: true,
  };
}

/**
 * Compute synchronized fine-pointer card hover tilt in degrees and radians:
 * rotateX(-pointerY * 12deg), rotateY(pointerX * 12deg)
 */
export function computeCardTilt(
  pointerXNorm: number,
  pointerYNorm: number,
): {
  rotXDeg: number;
  rotYDeg: number;
  rotXRad: number;
  rotYRad: number;
} {
  const px = clamp(pointerXNorm, -1, 1);
  const py = clamp(pointerYNorm, -1, 1);
  const rotXDeg = py === 0 ? 0 : -py * CARD_MAX_TILT_DEG;
  const rotYDeg = px === 0 ? 0 : px * CARD_MAX_TILT_DEG;
  const degToRad = Math.PI / 180;
  return {
    rotXDeg,
    rotYDeg,
    rotXRad: rotXDeg * degToRad,
    rotYRad: rotYDeg * degToRad,
  };
}

/**
 * Determine traveller visibility & clipping opacity inside #shop so the 3D mesh
 * never floats over #range, unrelated cards, or outside a horizontally scrolled mobile strip.
 */
export function computeAnchorCVisibility(
  packRect: BoxRect,
  clipBounds: { left: number; right: number; top: number; bottom: number },
  viewportHeight: number,
): { visible: boolean; opacity: number } {
  const packRight = packRect.left + packRect.width;
  const packBottom = packRect.top + packRect.height;

  // Horizontal overlap with visible strip / viewport bounds
  const overlapX = Math.max(
    0,
    Math.min(packRight, clipBounds.right) - Math.max(packRect.left, clipBounds.left),
  );
  const horizRatio = overlapX / Math.max(1, packRect.width);

  // Vertical overlap with shop section & viewport bounds
  const visTop = Math.max(0, clipBounds.top);
  const visBottom = Math.min(viewportHeight, clipBounds.bottom);
  const overlapY = Math.max(
    0,
    Math.min(packBottom, visBottom) - Math.max(packRect.top, visTop),
  );
  const vertRatio = overlapY / Math.max(1, packRect.height);

  // Smooth fade when card approaches strip/section edge, completely hidden below 35% overlap
  const minRatio = Math.min(horizRatio, vertRatio);
  if (minRatio <= 0.35) {
    return { visible: false, opacity: 0 };
  }
  const opacity = clamp((minRatio - 0.35) / 0.45, 0, 1);
  return { visible: opacity > 0.01, opacity };
}
