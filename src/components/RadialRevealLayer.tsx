import { useEffect, useRef } from 'react';
import {
  RADIAL_REVEAL_DURATION_MS,
  RADIAL_REVEAL_START_RATIO,
  computeRadialRevealMetrics,
} from '../lib/carousel-math';
import type { ProductTheme } from '../lib/color-extraction';
import { commitActiveThemeCssVars } from '../data/product-colors';

export interface RadialRevealRequest {
  id: number;
  theme: ProductTheme;
  slideDurationMs: number;
  immediate: boolean;
}

interface RadialRevealLayerProps {
  request: RadialRevealRequest | null;
  reducedMotion: boolean;
}

/**
 * Signature feathered circular radial color reveal synchronized with the
 * 3D carousel transition. Sits behind #gl (z-index: 1) so the 3D packaging
 * stays cleanly un-recolored above the expanding wave.
 */
export function RadialRevealLayer({
  request,
  reducedMotion,
}: RadialRevealLayerProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!request) return;
    const layer = layerRef.current;
    const { theme, slideDurationMs, immediate } = request;

    if (immediate || reducedMotion || !layer || slideDurationMs <= 0) {
      commitActiveThemeCssVars(theme);
      document.documentElement.style.setProperty('--rv', 'transparent');
      if (layer) {
        layer.style.opacity = '0';
        layer.style.maskImage = 'none';
        layer.style.webkitMaskImage = 'none';
      }
      return;
    }

    let rafId = 0;
    let delayTimer = 0;
    let cancelled = false;

    const startDelayMs = Math.round(slideDurationMs * RADIAL_REVEAL_START_RATIO);

    const runReveal = () => {
      if (cancelled) return;
      const startTime = performance.now();
      document.documentElement.style.setProperty('--rv', theme.primaryHex);
      layer.style.backgroundColor = theme.primaryHex;
      layer.style.opacity = '1';

      const step = (now: number) => {
        if (cancelled) return;
        const progress = Math.min(1, (now - startTime) / RADIAL_REVEAL_DURATION_MS);
        const { radiusPx, featherPx } = computeRadialRevealMetrics(
          window.innerWidth,
          window.innerHeight,
          progress,
        );

        const innerStop = Math.max(0, radiusPx - featherPx);
        const outerStop = radiusPx + featherPx * 0.2;
        const mask = `radial-gradient(circle at 50% 46%, rgba(0,0,0,1) ${innerStop.toFixed(1)}px, rgba(0,0,0,0) ${outerStop.toFixed(1)}px)`;
        layer.style.maskImage = mask;
        layer.style.webkitMaskImage = mask;

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          commitActiveThemeCssVars(theme);
          document.documentElement.style.setProperty('--rv', 'transparent');
          layer.style.opacity = '0';
          layer.style.maskImage = 'none';
          layer.style.webkitMaskImage = 'none';
        }
      };

      rafId = window.requestAnimationFrame(step);
    };

    delayTimer = window.setTimeout(runReveal, startDelayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(delayTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [request, reducedMotion]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      data-testid="radial-reveal-layer"
      className="pointer-events-none absolute inset-0 z-[1] opacity-0 will-change-[mask-image,opacity]"
    />
  );
}
