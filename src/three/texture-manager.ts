import * as THREE from 'three';
import { PRODUCTS, type Product } from '../data/products';
import { productColorRegistry } from '../data/product-colors';
import {
  createDefaultSilhouetteContour,
  extractSilhouetteContourFromAlpha,
  sampleContourPerimeter,
  type PackagingSilhouetteContour,
  type PerimeterUvSample,
} from '../lib/packaging-geometry-math';

export interface ProductTextureBundle {
  productId: string;
  frontTexture: THREE.Texture;
  backTexture: THREE.Texture;
  /** Edge-sampled continuous sRGB perimeter texture blending front and back edges */
  rimTexture: THREE.CanvasTexture;
  /** Extracted opaque silhouette contour shared across front, back, and stitched seam */
  contour: PackagingSilhouetteContour;
  /** Visible height / width ratio derived from non-transparent bounds */
  heightRatio: number;
  naturalWidth: number;
  naturalHeight: number;
  usedFallback: boolean;
}

function loadImageWithCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

async function loadImageWithFallback(
  remoteUrl: string,
  localUrl: string,
): Promise<{ image: HTMLImageElement; usedFallback: boolean }> {
  try {
    const image = await loadImageWithCors(remoteUrl);
    return { image, usedFallback: false };
  } catch {
    const image = await loadImageWithCors(localUrl);
    return { image, usedFallback: true };
  }
}

/**
 * Measure the visible non-transparent bounding box of the original packaging
 * so geometry proportions match the actual physical pack without stretching.
 */
function measureVisibleHeightRatio(image: HTMLImageElement): number {
  const natW = image.naturalWidth || image.width || 1;
  const natH = image.naturalHeight || image.height || 1;
  const rawRatio = natH / natW;

  try {
    const maxDim = 160;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(16, Math.round(natW * scale));
    const h = Math.max(16, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return rawRatio;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 24) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) return rawRatio;
    const visW = Math.max(1, maxX - minX + 1);
    const visH = Math.max(1, maxY - minY + 1);
    return visH / visW;
  } catch {
    return rawRatio;
  }
}

function rasterizeForSampling(
  image: HTMLImageElement,
  width: number,
  height: number,
  flipX: boolean,
): Uint8ClampedArray | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, width, height);
    if (flipX) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }
}

/**
 * Sample an opaque printed RGB color slightly inward from a perimeter UV coordinate
 * using a small opaque-weighted neighborhood so anti-aliased transparent halos never bleed in.
 */
function sampleOpaqueEdgeRgb(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  u: number,
  v: number,
): [number, number, number] {
  // Nudge 2.4% toward center so we read crisp printed packaging ink right inside the heat-seal
  const su = u + (0.5 - u) * 0.024;
  const sv = v + (0.5 - v) * 0.024;
  const cx = Math.max(0, Math.min(width - 1, Math.round(su * (width - 1))));
  const cy = Math.max(0, Math.min(height - 1, Math.round((1 - sv) * (height - 1))));

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;

  for (let dy = -1; dy <= 1; dy++) {
    const py = Math.max(0, Math.min(height - 1, cy + dy));
    for (let dx = -1; dx <= 1; dx++) {
      const px = Math.max(0, Math.min(width - 1, cx + dx));
      const idx = (py * width + px) * 4;
      const a = rgba[idx + 3];
      if (a >= 170) {
        const weight = a / 255;
        rSum += rgba[idx] * weight;
        gSum += rgba[idx + 1] * weight;
        bSum += rgba[idx + 2] * weight;
        wSum += weight;
      }
    }
  }

  if (wSum > 0) {
    return [rSum / wSum, gSum / wSum, bSum / wSum];
  }

  // Secondary inward fallback if edge pixel was still near a rounded corner
  const fu = u + (0.5 - u) * 0.07;
  const fv = v + (0.5 - v) * 0.07;
  const fx = Math.max(0, Math.min(width - 1, Math.round(fu * (width - 1))));
  const fy = Math.max(0, Math.min(height - 1, Math.round((1 - fv) * (height - 1))));
  const fIdx = (fy * width + fx) * 4;
  return [rgba[fIdx], rgba[fIdx + 1], rgba[fIdx + 2]];
}

function interpolatePerimeterUv(
  samples: readonly PerimeterUvSample[],
  tArc: number,
): { u: number; v: number } {
  const n = samples.length;
  if (n === 0) return { u: 0.5, v: 0.5 };
  if (tArc <= 0) return { u: samples[0].u, v: samples[0].v };
  if (tArc >= 1) return { u: samples[n - 1].u, v: samples[n - 1].v };

  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].tArc <= tArc) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(1e-6, b.tArc - a.tArc);
  const f = (tArc - a.tArc) / span;
  return {
    u: a.u + (b.u - a.u) * f,
    v: a.v + (b.v - a.v) * f,
  };
}

/**
 * Extract the shared silhouette contour and synthesize a continuous sRGB perimeter
 * seam texture directly sampled from the original front and mirrored back packaging edges.
 */
function buildContourAndRimTexture(
  frontImage: HTMLImageElement,
  backImage: HTMLImageElement,
  heightRatio: number,
): { contour: PackagingSilhouetteContour; rimTexture: THREE.CanvasTexture } {
  const sampleW = 128;
  const sampleH = 128;
  const frontData = rasterizeForSampling(frontImage, sampleW, sampleH, false);
  const backMirroredData = rasterizeForSampling(backImage, sampleW, sampleH, true);

  const contour = frontData
    ? extractSilhouetteContourFromAlpha(frontData, backMirroredData, sampleW, sampleH, 64)
    : createDefaultSilhouetteContour(64);

  const texW = 512;
  const texH = 16;
  const canvas = document.createElement('canvas');
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext('2d');

  if (ctx && frontData) {
    const perimeterSamples = sampleContourPerimeter(contour, heightRatio, 36, 52);
    const imgData = ctx.createImageData(texW, texH);
    const out = imgData.data;

    for (let px = 0; px < texW; px++) {
      const tArc = px / (texW - 1);
      const { u, v } = interpolatePerimeterUv(perimeterSamples, tArc);
      const frontRgb = sampleOpaqueEdgeRgb(frontData, sampleW, sampleH, u, v);
      const backRgb = backMirroredData
        ? sampleOpaqueEdgeRgb(backMirroredData, sampleW, sampleH, u, v)
        : frontRgb;

      // Subtle heat-sealed film depth shading (0.91 at edges, 0.85 along center crimp)
      for (let py = 0; py < texH; py++) {
        // Canvas py=0 maps to uv.y=1 (front edge), py=texH-1 maps to uv.y=0 (back edge)
        const blendBack = py / (texH - 1);
        const creaseShade = 0.91 - 0.06 * Math.sin(blendBack * Math.PI);
        const r = (frontRgb[0] * (1 - blendBack) + backRgb[0] * blendBack) * creaseShade;
        const g = (frontRgb[1] * (1 - blendBack) + backRgb[1] * blendBack) * creaseShade;
        const b = (frontRgb[2] * (1 - blendBack) + backRgb[2] * blendBack) * creaseShade;

        const offset = (py * texW + px) * 4;
        out[offset] = Math.max(0, Math.min(255, Math.round(r)));
        out[offset + 1] = Math.max(0, Math.min(255, Math.round(g)));
        out[offset + 2] = Math.max(0, Math.min(255, Math.round(b)));
        out[offset + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  } else if (ctx) {
    ctx.fillStyle = '#3a3430';
    ctx.fillRect(0, 0, texW, texH);
  }

  const rimTexture = new THREE.CanvasTexture(canvas);
  rimTexture.colorSpace = THREE.SRGBColorSpace;
  rimTexture.wrapS = THREE.RepeatWrapping;
  rimTexture.wrapT = THREE.ClampToEdgeWrapping;
  rimTexture.minFilter = THREE.LinearFilter;
  rimTexture.magFilter = THREE.LinearFilter;
  rimTexture.generateMipmaps = false;
  rimTexture.needsUpdate = true;

  return { contour, rimTexture };
}

function configureTexture(
  image: HTMLImageElement,
  maxAnisotropy: number,
): THREE.Texture {
  const tex = new THREE.Texture(image);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class TextureManager {
  private bundles = new Map<string, ProductTextureBundle>();
  private inFlight = new Map<string, Promise<ProductTextureBundle | null>>();
  private maxAnisotropy = 4;

  setMaxAnisotropy(value: number): void {
    this.maxAnisotropy = value;
  }

  getBundle(productId: string): ProductTextureBundle | undefined {
    return this.bundles.get(productId);
  }

  async loadProduct(product: Product): Promise<ProductTextureBundle | null> {
    const cached = this.bundles.get(product.id);
    if (cached) return cached;

    const existingPromise = this.inFlight.get(product.id);
    if (existingPromise) return existingPromise;

    const promise = (async () => {
      try {
        const [frontRes, backRes] = await Promise.all([
          loadImageWithFallback(product.frontImage, product.localFrontImage),
          loadImageWithFallback(product.backImage, product.localBackImage),
        ]);

        // Extract authentic packaging HEX directly from the loaded front image
        productColorRegistry.extractFromFrontImage(product.id, frontRes.image);

        const heightRatio = measureVisibleHeightRatio(frontRes.image);
        const frontTexture = configureTexture(frontRes.image, this.maxAnisotropy);
        const backTexture = configureTexture(backRes.image, this.maxAnisotropy);
        const { contour, rimTexture } = buildContourAndRimTexture(
          frontRes.image,
          backRes.image,
          heightRatio,
        );

        const bundle: ProductTextureBundle = {
          productId: product.id,
          frontTexture,
          backTexture,
          rimTexture,
          contour,
          heightRatio,
          naturalWidth: frontRes.image.naturalWidth || frontRes.image.width,
          naturalHeight: frontRes.image.naturalHeight || frontRes.image.height,
          usedFallback: frontRes.usedFallback || backRes.usedFallback,
        };

        this.bundles.set(product.id, bundle);
        return bundle;
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Texture load failed';
        productColorRegistry.markUnresolved(product.id, reason);
        return null;
      } finally {
        this.inFlight.delete(product.id);
      }
    })();

    this.inFlight.set(product.id, promise);
    return promise;
  }

  async preloadAll(
    onBundleReady?: (bundle: ProductTextureBundle) => void,
    maxInitialPreload = 8,
  ): Promise<void> {
    const windowSize = Math.max(1, Math.min(PRODUCTS.length, maxInitialPreload));
    const preloadSlice = PRODUCTS.slice(0, windowSize);

    // Load default product (Pork Tocino) first for fastest hero paint, then parallel load the preload window
    const first = preloadSlice[0];
    if (first) {
      const b = await this.loadProduct(first);
      if (b && onBundleReady) onBundleReady(b);
    }

    await Promise.all(
      preloadSlice.slice(1).map(async (product) => {
        const b = await this.loadProduct(product);
        if (b && onBundleReady) onBundleReady(b);
      }),
    );
  }

  dispose(): void {
    for (const bundle of this.bundles.values()) {
      bundle.frontTexture.dispose();
      bundle.backTexture.dispose();
      bundle.rimTexture.dispose();
    }
    this.bundles.clear();
    this.inFlight.clear();
  }
}
