export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export type ColorVerificationStatus = 'pending' | 'extracted' | 'verified' | 'unresolved';

export interface ProductTheme {
  productId: string;
  primaryHex: string;
  lightHex: string;
  darkHex: string;
  glowColor: string;
  foregroundHex: string;
  mutedForeground: string;
  ringStroke: string;
  measuredRgb: RgbColor | null;
  status: ColorVerificationStatus;
  sampleCount: number;
  error?: string;
}

export const NEUTRAL_FALLBACK_HEX = '#F8F2EA';

export function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) * 60;
  } else {
    h = ((rn - gn) / d + 4) * 60;
  }

  return { h, s, l };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (h < 60) {
    rp = c;
    gp = x;
  } else if (h < 120) {
    rp = x;
    gp = c;
  } else if (h < 180) {
    gp = c;
    bp = x;
  } else if (h < 240) {
    gp = x;
    bp = c;
  } else if (h < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

/** WCAG 2.1 relative luminance */
export function relativeLuminance({ r, g, b }: RgbColor): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Pick highest-contrast brand ink (#1D1A22) or cream (#F8F2EA) foreground */
export function pickAccessibleForeground(bg: RgbColor): '#1D1A22' | '#F8F2EA' {
  const ink = hexToRgb('#1D1A22');
  const cream = hexToRgb('#F8F2EA');
  return contrastRatio(bg, ink) >= contrastRatio(bg, cream) ? '#1D1A22' : '#F8F2EA';
}

export function deriveThemeFromRgb(
  productId: string,
  rgb: RgbColor,
  sampleCount: number,
  status: ColorVerificationStatus = 'extracted',
): ProductTheme {
  const primaryHex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);

  const lightRgb = hslToRgb({
    h: hsl.h,
    s: Math.min(1, hsl.s * 0.92),
    l: Math.min(0.92, hsl.l + (1 - hsl.l) * 0.34),
  });
  const darkRgb = hslToRgb({
    h: hsl.h,
    s: Math.min(1, hsl.s * 1.04),
    l: Math.max(0.08, hsl.l * 0.62),
  });

  const foregroundHex = pickAccessibleForeground(rgb);
  const isLightForeground = foregroundHex === '#F8F2EA';

  return {
    productId,
    primaryHex,
    lightHex: rgbToHex(lightRgb),
    darkHex: rgbToHex(darkRgb),
    glowColor: `rgba(${clampByte(lightRgb.r)}, ${clampByte(lightRgb.g)}, ${clampByte(lightRgb.b)}, 0.42)`,
    foregroundHex,
    mutedForeground: isLightForeground
      ? 'rgba(248, 242, 234, 0.76)'
      : 'rgba(29, 26, 34, 0.72)',
    ringStroke: isLightForeground
      ? 'rgba(248, 242, 234, 0.22)'
      : 'rgba(29, 26, 34, 0.16)',
    measuredRgb: rgb,
    status,
    sampleCount,
  };
}

export function createNeutralTheme(
  productId: string,
  status: 'pending' | 'unresolved' = 'pending',
  error?: string,
): ProductTheme {
  const rgb = hexToRgb(NEUTRAL_FALLBACK_HEX);
  return {
    ...deriveThemeFromRgb(productId, rgb, 0, status),
    measuredRgb: null,
    error,
  };
}

/**
 * Filter rules for printed packaging pixels:
 * - Ignore transparent pixels (alpha < 210)
 * - Ignore near-white & neutral clear plastic glare (low saturation or very high lightness)
 * - Ignore dark shadows & printed black text (very low lightness)
 */
export function isQualifiedPackagingPixel(
  r: number,
  g: number,
  b: number,
  a: number,
): boolean {
  if (a < 210) return false;
  const { s, l } = rgbToHsl({ r, g, b });
  // Reject dark shadows / black copy
  if (l < 0.13) return false;
  // Reject near-white glare, clear plastic highlights, white borders
  if (l > 0.84) return false;
  // Reject grey / neutral plastic & desaturated reflections
  if (s < 0.28) return false;
  // Reject pale washed-out highlights
  if (l > 0.72 && s < 0.42) return false;
  return true;
}

/**
 * Determine whether a normalized (nx, ny) coordinate belongs to the printed
 * packaging header/border band rather than the shared center Isabel logo badge
 * or the central meat-photograph / transparent product window.
 */
export function isPrintedPackagingZone(
  nx: number,
  ny: number,
  aspectRatio: number,
): boolean {
  // Exclude thin outer anti-aliased edge and dark crimped heat-seal strips
  if (nx < 0.04 || nx > 0.96 || ny < 0.075 || ny > 0.96) return false;

  // Exclude the shared center Isabel Excelente logo & header shield
  const inCenterLogoZone = nx >= 0.26 && nx <= 0.74 && ny <= 0.29;
  if (inCenterLogoZone) return false;

  // Upper printed flavor header shoulders (present on all 5 packages)
  if (ny <= 0.30) return true;

  // Wide flat packs (e.g. Cheezy Ham, aspect > 1.35): bottom printed color band
  if (aspectRatio > 1.35 && ny >= 0.84) return true;

  // Tall / square-ish pouches: printed left/right side borders above serving photo
  if (aspectRatio <= 1.35 && ny <= 0.44 && (nx <= 0.24 || nx >= 0.78)) return true;

  return false;
}

export interface KMeansCluster {
  centroid: RgbColor;
  count: number;
  score: number;
}

/**
 * Deterministic K-means color clustering over RGB samples.
 * Initializes centroids evenly across hue-sorted samples so results are reproducible.
 */
export function runDeterministicKMeans(
  samples: RgbColor[],
  k = 5,
  iterations = 12,
): KMeansCluster[] {
  if (samples.length === 0) return [];

  const clusterCount = Math.min(k, samples.length);
  const sorted = [...samples].sort((a, b) => {
    const ha = rgbToHsl(a).h;
    const hb = rgbToHsl(b).h;
    return ha - hb;
  });

  // Deterministic initial centroids spaced across the hue-sorted distribution
  const centroids: RgbColor[] = [];
  for (let i = 0; i < clusterCount; i++) {
    const idx = Math.min(
      sorted.length - 1,
      Math.floor(((i + 0.5) / clusterCount) * sorted.length),
    );
    centroids.push({ ...sorted[idx] });
  }

  const assignments = new Int32Array(samples.length);

  for (let iter = 0; iter < iterations; iter++) {
    let changed = false;

    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      let bestIdx = 0;
      let bestDist = Infinity;

      for (let c = 0; c < clusterCount; c++) {
        const cen = centroids[c];
        const dr = p.r - cen.r;
        const dg = p.g - cen.g;
        const db = p.b - cen.b;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = c;
        }
      }

      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
    }

    const sumR = new Float64Array(clusterCount);
    const sumG = new Float64Array(clusterCount);
    const sumB = new Float64Array(clusterCount);
    const counts = new Int32Array(clusterCount);

    for (let i = 0; i < samples.length; i++) {
      const c = assignments[i];
      sumR[c] += samples[i].r;
      sumG[c] += samples[i].g;
      sumB[c] += samples[i].b;
      counts[c] += 1;
    }

    for (let c = 0; c < clusterCount; c++) {
      if (counts[c] > 0) {
        centroids[c] = {
          r: sumR[c] / counts[c],
          g: sumG[c] / counts[c],
          b: sumB[c] / counts[c],
        };
      }
    }

    if (!changed) break;
  }

  const finalCounts = new Int32Array(clusterCount);
  for (let i = 0; i < samples.length; i++) {
    finalCounts[assignments[i]] += 1;
  }

  const clusters: KMeansCluster[] = [];
  for (let c = 0; c < clusterCount; c++) {
    if (finalCounts[c] === 0) continue;
    const centroid: RgbColor = {
      r: clampByte(centroids[c].r),
      g: clampByte(centroids[c].g),
      b: clampByte(centroids[c].b),
    };
    const hsl = rgbToHsl(centroid);
    // Score combines pixel dominance with chromatic printed-ink saturation
    // and rejects washed-out or near-black clusters
    const lightnessWeight = hsl.l >= 0.16 && hsl.l <= 0.72 ? 1.0 : 0.45;
    const saturationWeight = 0.45 + hsl.s * 0.95;
    const score = finalCounts[c] * saturationWeight * lightnessWeight;
    clusters.push({ centroid, count: finalCounts[c], score });
  }

  return clusters.sort((a, b) => b.score - a.score);
}

/**
 * Pure RGBA buffer analyzer (used both in browser Canvas API and unit tests).
 */
export function extractDominantColorFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { rgb: RgbColor; sampleCount: number } | null {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return null;
  }

  const aspectRatio = width / height;
  const primarySamples: RgbColor[] = [];
  const fallbackSamples: RgbColor[] = [];

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      if (!isQualifiedPackagingPixel(r, g, b, a)) continue;

      const nx = x / width;
      if (isPrintedPackagingZone(nx, ny, aspectRatio)) {
        primarySamples.push({ r, g, b });
      } else {
        fallbackSamples.push({ r, g, b });
      }
    }
  }

  const activeSamples = primarySamples.length >= 40 ? primarySamples : fallbackSamples;
  if (activeSamples.length === 0) return null;

  const clusters = runDeterministicKMeans(activeSamples, 5, 14);
  if (clusters.length === 0) return null;

  return {
    rgb: clusters[0].centroid,
    sampleCount: activeSamples.length,
  };
}

/**
 * Extract dominant printed packaging color from an already-loaded HTMLImageElement
 * using an offscreen Canvas 2D context.
 */
export function extractPackagingThemeFromImage(
  productId: string,
  image: HTMLImageElement,
): ProductTheme {
  try {
    const maxDim = 180;
    const natW = image.naturalWidth || image.width;
    const natH = image.naturalHeight || image.height;
    if (natW <= 0 || natH <= 0) {
      return createNeutralTheme(productId, 'unresolved', 'Image had zero dimensions');
    }

    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(24, Math.round(natW * scale));
    const height = Math.max(24, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return createNeutralTheme(productId, 'unresolved', 'Canvas 2D context unavailable');
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);

    const extracted = extractDominantColorFromRgba(imageData.data, width, height);
    if (!extracted) {
      return createNeutralTheme(productId, 'unresolved', 'No qualified printed packaging pixels');
    }

    return deriveThemeFromRgb(productId, extracted.rgb, extracted.sampleCount, 'extracted');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Canvas color extraction failed';
    return createNeutralTheme(productId, 'unresolved', message);
  }
}
