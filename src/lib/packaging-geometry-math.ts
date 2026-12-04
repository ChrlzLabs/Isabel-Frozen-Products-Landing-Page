import type { PackagingStyle } from '../data/products';

/**
 * Normalized 2D opaque silhouette contour extracted from a product's
 * front and horizontally-mirrored back packaging alpha masks.
 * All coordinates are in [0, 1] texture UV space (u: left->right, v: bottom->top).
 */
export interface PackagingSilhouetteContour {
  samples: number;
  leftU: number[];
  rightU: number[];
  bottomV: number[];
  topV: number[];
  vMin: number;
  vMax: number;
}

export interface PackagingMeshBuffers {
  positions: Float32Array;
  uvs: Float32Array;
  normals?: Float32Array;
  indices: Uint32Array;
}

export interface SealedPackagingGeometryData {
  front: PackagingMeshBuffers;
  back: PackagingMeshBuffers;
  rim: PackagingMeshBuffers;
  seamHalfZ: number;
  maxCenterHalfZ: number;
  aspectScale: number;
}

export interface PerimeterUvSample {
  u: number;
  v: number;
  tArc: number;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Linearly sample a 1D curve array at normalized parameter t in [0, 1].
 */
export function sampleCurve(curve: readonly number[], t: number): number {
  const n = curve.length;
  if (n === 0) return 0.5;
  if (n === 1) return curve[0];
  const clamped = clamp(t, 0, 1);
  const scaled = clamped * (n - 1);
  const i0 = Math.floor(scaled);
  const i1 = Math.min(n - 1, i0 + 1);
  const frac = scaled - i0;
  return curve[i0] * (1 - frac) + curve[i1] * frac;
}

function smoothCurve(values: number[], passes: number): number[] {
  let current = values.slice();
  const n = current.length;
  if (n < 3) return current;

  for (let p = 0; p < passes; p++) {
    const next = current.slice();
    for (let i = 1; i < n - 1; i++) {
      next[i] = current[i - 1] * 0.25 + current[i] * 0.5 + current[i + 1] * 0.25;
    }
    // Gently pull endpoints toward their immediate neighbor to avoid corner spikes
    next[0] = current[0] * 0.65 + current[1] * 0.35;
    next[n - 1] = current[n - 1] * 0.65 + current[n - 2] * 0.35;
    current = next;
  }
  return current;
}

/**
 * Default fallback rectangular contour if image pixels cannot be inspected.
 */
export function createDefaultSilhouetteContour(samples = 64): PackagingSilhouetteContour {
  const leftU = new Array<number>(samples).fill(0.01);
  const rightU = new Array<number>(samples).fill(0.99);
  const bottomV = new Array<number>(samples).fill(0.01);
  const topV = new Array<number>(samples).fill(0.99);
  return {
    samples,
    leftU,
    rightU,
    bottomV,
    topV,
    vMin: 0.01,
    vMax: 0.99,
  };
}

/**
 * Extract a smooth, noise-filtered silhouette contour from the conservative alpha
 * intersection of the front texture and horizontally mirrored back texture.
 * Using the shared opaque intersection ensures both front and back faces remain
 * 100% opaque right up to the stitched perimeter seam (preventing alphaTest gaps).
 */
export function extractSilhouetteContourFromAlpha(
  frontRgba: Uint8ClampedArray,
  backMirroredRgba: Uint8ClampedArray | null,
  width: number,
  height: number,
  samples = 64,
  alphaThreshold = 150,
): PackagingSilhouetteContour {
  if (width < 4 || height < 4) {
    return createDefaultSilhouetteContour(samples);
  }

  const totalPixels = width * height;
  const opaque = new Uint8Array(totalPixels);
  let opaqueCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    const fa = frontRgba[i * 4 + 3] >= alphaThreshold;
    const ba = backMirroredRgba ? backMirroredRgba[i * 4 + 3] >= alphaThreshold : true;
    if (fa && ba) {
      opaque[i] = 1;
      opaqueCount++;
    }
  }

  // Fallback to front-only alpha if intersection was degenerate
  if (opaqueCount < totalPixels * 0.05) {
    opaqueCount = 0;
    for (let i = 0; i < totalPixels; i++) {
      if (frontRgba[i * 4 + 3] >= alphaThreshold) {
        opaque[i] = 1;
        opaqueCount++;
      } else {
        opaque[i] = 0;
      }
    }
    if (opaqueCount < totalPixels * 0.02) {
      return createDefaultSilhouetteContour(samples);
    }
  }

  const minRowOpaqueRun = Math.max(3, Math.round(width * 0.14));
  const minColOpaqueRun = Math.max(3, Math.round(height * 0.14));

  // Find valid top & bottom image rows (y=0 is top -> v=1, y=height-1 is bottom -> v=0)
  let yTop = 0;
  let yBottom = height - 1;
  let foundY = false;

  for (let y = 0; y < height; y++) {
    let count = 0;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      count += opaque[rowOffset + x];
    }
    if (count >= minRowOpaqueRun) {
      if (!foundY) {
        yTop = y;
        foundY = true;
      }
      yBottom = y;
    }
  }

  if (!foundY || yBottom - yTop < 4) {
    return createDefaultSilhouetteContour(samples);
  }

  const insetU = 1.25 / width;
  const insetV = 1.25 / height;

  const vMin = clamp(1 - yBottom / (height - 1) + insetV, 0, 0.45);
  const vMax = clamp(1 - yTop / (height - 1) - insetV, 0.55, 1);

  const rawLeftU = new Array<number>(samples);
  const rawRightU = new Array<number>(samples);

  for (let j = 0; j < samples; j++) {
    const t = j / (samples - 1);
    const v = vMin + t * (vMax - vMin);
    const y = clamp(Math.round((1 - v) * (height - 1)), yTop, yBottom);
    const rowOffset = y * width;

    // Scan inward for a solid 2-pixel opaque run to ignore 1px anti-alias dust
    let lx = -1;
    for (let x = 0; x < width - 1; x++) {
      if (opaque[rowOffset + x] && opaque[rowOffset + x + 1]) {
        lx = x;
        break;
      }
    }

    let rx = -1;
    for (let x = width - 1; x > 0; x--) {
      if (opaque[rowOffset + x] && opaque[rowOffset + x - 1]) {
        rx = x;
        break;
      }
    }

    if (lx < 0 || rx < 0 || rx - lx < 4) {
      rawLeftU[j] = j > 0 ? rawLeftU[j - 1] : 0.02;
      rawRightU[j] = j > 0 ? rawRightU[j - 1] : 0.98;
    } else {
      const lu = clamp(lx / (width - 1) + insetU, 0.002, 0.46);
      const ru = clamp(rx / (width - 1) - insetU, 0.54, 0.998);
      rawLeftU[j] = lu;
      rawRightU[j] = Math.max(lu + 0.12, ru);
    }
  }

  const leftU = smoothCurve(rawLeftU, 2);
  const rightU = smoothCurve(rawRightU, 2);

  // Measure top and bottom vertical bounds across the mid-height horizontal span
  const midIdx = Math.floor(samples / 2);
  const spanMinU = leftU[midIdx];
  const spanMaxU = rightU[midIdx];
  const rawBottomV = new Array<number>(samples);
  const rawTopV = new Array<number>(samples);

  for (let i = 0; i < samples; i++) {
    const s = i / (samples - 1);
    const u = spanMinU + s * (spanMaxU - spanMinU);
    const x = clamp(Math.round(u * (width - 1)), 0, width - 1);

    let colCount = 0;
    for (let y = 0; y < height; y++) {
      colCount += opaque[y * width + x];
    }

    if (colCount < minColOpaqueRun) {
      rawBottomV[i] = vMin;
      rawTopV[i] = vMax;
      continue;
    }

    let topY = -1;
    for (let y = 0; y < height - 1; y++) {
      if (opaque[y * width + x] && opaque[(y + 1) * width + x]) {
        topY = y;
        break;
      }
    }

    let botY = -1;
    for (let y = height - 1; y > 0; y--) {
      if (opaque[y * width + x] && opaque[(y - 1) * width + x]) {
        botY = y;
        break;
      }
    }

    if (topY < 0 || botY < 0 || botY - topY < 4) {
      rawBottomV[i] = vMin;
      rawTopV[i] = vMax;
    } else {
      const bv = clamp(1 - botY / (height - 1) + insetV, vMin, 0.45);
      const tv = clamp(1 - topY / (height - 1) - insetV, 0.55, vMax);
      rawBottomV[i] = bv;
      rawTopV[i] = Math.max(bv + 0.12, tv);
    }
  }

  const bottomV = smoothCurve(rawBottomV, 2);
  const topV = smoothCurve(rawTopV, 2);

  return {
    samples,
    leftU,
    rightU,
    bottomV,
    topV,
    vMin,
    vMax,
  };
}

/**
 * Map a normalized grid coordinate (s, t) in [0, 1]^2 onto the exact texture UV
 * (uTex, vTex) inside the measured silhouette contour.
 * Guarantees strict monotonicity and exact alignment on all 4 perimeter edges.
 */
export function mapGridToContourUv(
  s: number,
  t: number,
  contour: PackagingSilhouetteContour,
): { uTex: number; vTex: number } {
  const cs = clamp(s, 0, 1);
  const ct = clamp(t, 0, 1);

  const b = sampleCurve(contour.bottomV, cs);
  const top = sampleCurve(contour.topV, cs);
  const vTex = b + ct * Math.max(0.05, top - b);

  const vSpan = Math.max(1e-4, contour.vMax - contour.vMin);
  const tRow = clamp((vTex - contour.vMin) / vSpan, 0, 1);
  const l = sampleCurve(contour.leftU, tRow);
  const r = sampleCurve(contour.rightU, tRow);
  const uTex = l + cs * Math.max(0.05, r - l);

  return { uTex, vTex };
}

/**
 * Compute aspect-normalized thickness scale so landscape packages
 * (e.g. Skinless Longganisa heightRatio ~0.76, Cheezy Ham heightRatio ~0.58)
 * maintain physically realistic depth relative to visual height instead of
 * inflating when scaled by productHeight / heightRatio.
 */
export function computeAspectThicknessScale(heightRatio: number): number {
  const safeRatio = Math.max(0.35, heightRatio);
  return clamp(safeRatio / 1.35, 0.36, 1.0);
}

/**
 * Compute the razor-thin heat-sealed perimeter half-thickness in local mesh units.
 */
export function computeSeamHalfThickness(heightRatio: number): number {
  const aspectScale = computeAspectThicknessScale(heightRatio);
  return 0.0021 * aspectScale;
}

/**
 * Compute continuous sealed half-thickness at grid coordinate (s, t) in [0, 1]^2.
 * Front surface sits at +halfZ, back surface sits at -halfZ.
 * Strictly equals seamHalfZ on all 4 silhouette edges (s=0, s=1, t=0, t=1) so
 * front, back, and perimeter seam meet with zero gap at every viewing angle.
 */
export function computeSealedHalfThickness(
  s: number,
  t: number,
  style: PackagingStyle,
  puffAmount: number,
  baseThickness: number,
  heightRatio: number,
): number {
  const aspectScale = computeAspectThicknessScale(heightRatio);
  const seamHalfZ = computeSeamHalfThickness(heightRatio);

  const u = clamp(s, 0, 1) * 2 - 1; // [-1, 1]
  const v = clamp(t, 0, 1) * 2 - 1; // [-1, 1]
  const au = Math.abs(u);
  const av = Math.abs(v);

  const edgeDistX = Math.max(0, 1 - au);
  const edgeDistY = Math.max(0, 1 - av);

  // Smooth heat-sealed flange taper: strictly 0 at boundary, ramps cleanly inward
  const lipX = smoothstep(0.0, 0.15, edgeDistX);
  const lipY = smoothstep(0.0, 0.13, edgeDistY);
  const coreTaper = lipX * lipY;

  let coreFactor = 0.5;
  let puffFactor = 0.85;
  let stylePuff = 0;

  if (style === 'vacuum-flat') {
    // Crisp flat vacuum-sealed sliced ham pack (e.g. Cheezy Ham)
    coreFactor = 0.44;
    puffFactor = 0.78;
    const maskX = Math.pow(smoothstep(0.0, 0.16, edgeDistX), 0.75);
    const maskY = Math.pow(smoothstep(0.0, 0.24, edgeDistY), 0.85);
    const subtleWave = 1 + 0.04 * Math.cos(u * Math.PI * 3);
    stylePuff = maskX * maskY * subtleWave;
  } else if (style === 'flexible-pillow') {
    // Plump pillow sausage pouch with crimped heat-sealed ends (e.g. Skinless Longganisa)
    coreFactor = 0.44;
    puffFactor = 0.74;
    const domeX = Math.cos(Math.min(1, au / 0.96) * (Math.PI / 2));
    const domeY = Math.cos(Math.min(1, av / 0.94) * (Math.PI / 2));
    const pillow = Math.pow(Math.max(0, domeX * domeY), 0.72);
    stylePuff = pillow * coreTaper;
  } else {
    // vacuum-contoured (Pork Tocino, Beef Tapa, Pork BBQ)
    coreFactor = 0.48;
    puffFactor = 0.82;
    const domeX = Math.cos(Math.min(1, au / 0.95) * (Math.PI / 2));
    const domeY = Math.cos(Math.min(1, av / 0.93) * (Math.PI / 2));
    const gravityWeight = 0.88 + 0.18 * Math.max(0, -v);
    const baseContour = Math.pow(Math.max(0, domeX * domeY), 0.8);
    stylePuff = baseContour * gravityWeight * coreTaper;
  }

  const coreHalf = baseThickness * coreFactor * aspectScale * coreTaper;
  const puffHalf = puffAmount * puffFactor * aspectScale * stylePuff;

  return seamHalfZ + coreHalf + puffHalf;
}

/**
 * Walk the closed perimeter loop of a (segX+1) x (segY+1) grid counter-clockwise
 * (bottom -> right -> top -> left) and return the UV & arc-length coordinates
 * for edge-sampled rim texture generation.
 */
export function sampleContourPerimeter(
  contour: PackagingSilhouetteContour,
  heightRatio: number,
  segX = 36,
  segY = 52,
): PerimeterUvSample[] {
  const gridCoords: Array<{ i: number; j: number }> = [];

  for (let i = 0; i <= segX; i++) gridCoords.push({ i, j: 0 });
  for (let j = 1; j <= segY; j++) gridCoords.push({ i: segX, j });
  for (let i = segX - 1; i >= 0; i--) gridCoords.push({ i, j: segY });
  for (let j = segY - 1; j >= 0; j--) gridCoords.push({ i: 0, j });

  const pts = gridCoords.map(({ i, j }) => {
    const s = i / segX;
    const t = j / segY;
    const { uTex, vTex } = mapGridToContourUv(s, t, contour);
    const x = uTex - 0.5;
    const y = (vTex - 0.5) * heightRatio;
    return { u: uTex, v: vTex, x, y };
  });

  const cumDist = new Array<number>(pts.length).fill(0);
  let totalDist = 0;
  for (let k = 1; k < pts.length; k++) {
    const dx = pts[k].x - pts[k - 1].x;
    const dy = pts[k].y - pts[k - 1].y;
    totalDist += Math.hypot(dx, dy);
    cumDist[k] = totalDist;
  }

  const denom = Math.max(1e-6, totalDist);
  return pts.map((pt, k) => ({
    u: pt.u,
    v: pt.v,
    tArc: cumDist[k] / denom,
  }));
}

/**
 * Build unified, zero-gap front, back, and stitched perimeter seam geometry buffers.
 * - Front surface: outward +Z normals, exact 1:1 UV (uTex, vTex).
 * - Back surface: outward -Z normals, exact unmirrored UV (1 - uTex, vTex) readable at 180°.
 * - Rim seam: shares the exact (x, y, +-seamHalfZ) boundary vertices with front & back,
 *   with outward perimeter normals and continuous arc-length UVs (tArc, 1..0).
 */
export function buildSealedPackagingGeometryData(
  heightRatio: number,
  style: PackagingStyle,
  puffAmount: number,
  baseThickness: number,
  contour: PackagingSilhouetteContour = createDefaultSilhouetteContour(),
  segX = 36,
  segY = 52,
): SealedPackagingGeometryData {
  const cols = segX + 1;
  const rows = segY + 1;
  const vertCount = cols * rows;

  const frontPositions = new Float32Array(vertCount * 3);
  const frontUvs = new Float32Array(vertCount * 2);
  const backPositions = new Float32Array(vertCount * 3);
  const backUvs = new Float32Array(vertCount * 2);

  const aspectScale = computeAspectThicknessScale(heightRatio);
  const seamHalfZ = computeSeamHalfThickness(heightRatio);
  let maxCenterHalfZ = seamHalfZ;

  for (let j = 0; j < rows; j++) {
    const t = j / segY;
    for (let i = 0; i < cols; i++) {
      const s = i / segX;
      const idx = j * cols + i;

      const { uTex, vTex } = mapGridToContourUv(s, t, contour);
      const x = uTex - 0.5;
      const y = (vTex - 0.5) * heightRatio;
      const halfZ = computeSealedHalfThickness(
        s,
        t,
        style,
        puffAmount,
        baseThickness,
        heightRatio,
      );

      if (halfZ > maxCenterHalfZ) maxCenterHalfZ = halfZ;

      const p3 = idx * 3;
      const p2 = idx * 2;

      frontPositions[p3] = x;
      frontPositions[p3 + 1] = y;
      frontPositions[p3 + 2] = halfZ;
      frontUvs[p2] = uTex;
      frontUvs[p2 + 1] = vTex;

      // Back shares exact (x, y) and mirrors z to -halfZ; backU = 1 - uTex reads cleanly at 180°
      backPositions[p3] = x;
      backPositions[p3 + 1] = y;
      backPositions[p3 + 2] = -halfZ;
      backUvs[p2] = 1 - uTex;
      backUvs[p2 + 1] = vTex;
    }
  }

  const quadCount = segX * segY;
  const frontIndices = new Uint32Array(quadCount * 6);
  const backIndices = new Uint32Array(quadCount * 6);

  let ptr = 0;
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols + 1;
      const d = a + cols;

      // Front: CCW viewed from +Z -> outward +Z normal
      frontIndices[ptr] = a;
      frontIndices[ptr + 1] = b;
      frontIndices[ptr + 2] = c;
      frontIndices[ptr + 3] = a;
      frontIndices[ptr + 4] = c;
      frontIndices[ptr + 5] = d;

      // Back: reversed winding -> outward -Z normal
      backIndices[ptr] = a;
      backIndices[ptr + 1] = c;
      backIndices[ptr + 2] = b;
      backIndices[ptr + 3] = a;
      backIndices[ptr + 4] = d;
      backIndices[ptr + 5] = c;

      ptr += 6;
    }
  }

  // Build closed perimeter seam sharing EXACT boundary vertices with front & back
  const perimeterGridIndices: number[] = [];
  for (let i = 0; i <= segX; i++) perimeterGridIndices.push(i);
  for (let j = 1; j <= segY; j++) perimeterGridIndices.push(j * cols + segX);
  for (let i = segX - 1; i >= 0; i--) perimeterGridIndices.push(segY * cols + i);
  for (let j = segY - 1; j >= 0; j--) perimeterGridIndices.push(j * cols);

  const pLen = perimeterGridIndices.length;
  const cumArc = new Float32Array(pLen);
  let totalArc = 0;
  for (let k = 1; k < pLen; k++) {
    const prevIdx = perimeterGridIndices[k - 1] * 3;
    const currIdx = perimeterGridIndices[k] * 3;
    totalArc += Math.hypot(
      frontPositions[currIdx] - frontPositions[prevIdx],
      frontPositions[currIdx + 1] - frontPositions[prevIdx + 1],
    );
    cumArc[k] = totalArc;
  }
  const safeArc = Math.max(1e-6, totalArc);

  const rimPositions = new Float32Array(pLen * 2 * 3);
  const rimNormals = new Float32Array(pLen * 2 * 3);
  const rimUvs = new Float32Array(pLen * 2 * 2);
  const rimIndices = new Uint32Array((pLen - 1) * 6);

  for (let k = 0; k < pLen; k++) {
    const gIdx = perimeterGridIndices[k] * 3;
    const x = frontPositions[gIdx];
    const y = frontPositions[gIdx + 1];
    const fz = frontPositions[gIdx + 2];
    const bz = backPositions[gIdx + 2];

    // Smooth outward 2D perimeter normal from neighboring boundary vertices
    const prevK = k === 0 ? pLen - 2 : k - 1;
    const nextK = k === pLen - 1 ? 1 : k + 1;
    const prevG = perimeterGridIndices[prevK] * 3;
    const nextG = perimeterGridIndices[nextK] * 3;
    const tx = frontPositions[nextG] - frontPositions[prevG];
    const ty = frontPositions[nextG + 1] - frontPositions[prevG + 1];
    const tLen = Math.hypot(tx, ty) || 1;
    // CCW loop tangent (tx, ty) -> outward normal is (ty, -tx)
    const nx = ty / tLen;
    const ny = -tx / tLen;

    const vBase = k * 2;
    const posOff = vBase * 3;
    const uvOff = vBase * 2;
    const tArc = cumArc[k] / safeArc;

    // Front-edge vertex (uv.y = 1 -> top of rim texture = front edge color)
    rimPositions[posOff] = x;
    rimPositions[posOff + 1] = y;
    rimPositions[posOff + 2] = fz;
    rimNormals[posOff] = nx;
    rimNormals[posOff + 1] = ny;
    rimNormals[posOff + 2] = 0;
    rimUvs[uvOff] = tArc;
    rimUvs[uvOff + 1] = 1;

    // Back-edge vertex (uv.y = 0 -> bottom of rim texture = back edge color)
    rimPositions[posOff + 3] = x;
    rimPositions[posOff + 4] = y;
    rimPositions[posOff + 5] = bz;
    rimNormals[posOff + 3] = nx;
    rimNormals[posOff + 4] = ny;
    rimNormals[posOff + 5] = 0;
    rimUvs[uvOff + 2] = tArc;
    rimUvs[uvOff + 3] = 0;

    if (k < pLen - 1) {
      const iOff = k * 6;
      const b0 = vBase;
      const b1 = vBase + 1;
      const b2 = vBase + 2;
      const b3 = vBase + 3;
      // Verified outward winding for CCW perimeter loop:
      // (b1 - b0) x (b2 - b0) = (0,0,-2*hz) x (tx,ty,0) = (2*hz*ty, -2*hz*tx, 0)
      rimIndices[iOff] = b0;
      rimIndices[iOff + 1] = b1;
      rimIndices[iOff + 2] = b2;
      rimIndices[iOff + 3] = b2;
      rimIndices[iOff + 4] = b1;
      rimIndices[iOff + 5] = b3;
    }
  }

  return {
    front: {
      positions: frontPositions,
      uvs: frontUvs,
      indices: frontIndices,
    },
    back: {
      positions: backPositions,
      uvs: backUvs,
      indices: backIndices,
    },
    rim: {
      positions: rimPositions,
      uvs: rimUvs,
      normals: rimNormals,
      indices: rimIndices,
    },
    seamHalfZ,
    maxCenterHalfZ,
    aspectScale,
  };
}
