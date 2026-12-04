import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '../data/products';
import {
  createSeededParticles,
  evaluateParticleFrame,
  type ParticleSeed,
} from '../lib/discovery-math';

interface ParticleStormLayerProps {
  activeProduct: Product;
  reducedMotion: boolean;
  /** External imperative updater hook registered with parent frame sync */
  registerUpdater: (fn: (q: number, vw: number, vh: number) => void) => void;
}

function ParticleCutoutImage({
  productId,
  primary,
  fallback,
}: {
  productId: string;
  primary: string;
  fallback: string;
}) {
  const [src, setSrc] = useState(primary);

  useEffect(() => {
    setSrc(primary);
  }, [primary]);

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      data-particle-product={productId}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== fallback) setSrc(fallback);
      }}
      className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(18,15,22,0.38)]"
    />
  );
}

/**
 * 20-particle outward food cutout storm driven directly via DOM transforms
 * during the final 24% of Section 02 (q in [0, 1]).
 * Uses 100% active product meal cutouts exclusively (no multi-product mixing).
 */
export function ParticleStormLayer({
  activeProduct,
  reducedMotion,
  registerUpdater,
}: ParticleStormLayerProps) {
  const seeds: ParticleSeed[] = useMemo(() => createSeededParticles(20), []);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    registerUpdater((q: number, vw: number, vh: number) => {
      const container = containerRef.current;
      if (!container) return;

      if (reducedMotion || q <= 0.001 || q >= 0.999) {
        container.style.opacity = '0';
        container.style.visibility = 'hidden';
        return;
      }

      container.style.opacity = '1';
      container.style.visibility = 'visible';

      const baseSize = vw <= 820 ? 78 : 112;

      for (let i = 0; i < seeds.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const frame = evaluateParticleFrame(seeds[i], q, vw, vh);
        if (!frame.visible) {
          el.style.opacity = '0';
          continue;
        }
        const half = baseSize / 2;
        el.style.opacity = frame.opacity.toFixed(3);
        el.style.transform = `translate3d(${(frame.x - half).toFixed(1)}px, ${(frame.y - half).toFixed(1)}px, 0) scale(${frame.scale.toFixed(3)}) rotate(${frame.rotationDeg.toFixed(1)}deg)`;
      }
    });
  }, [registerUpdater, reducedMotion, seeds]);

  if (reducedMotion) return null;

  return (
    <div
      ref={containerRef}
      data-testid="discovery-particle-storm"
      data-cutout-product={activeProduct.id}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ opacity: 0, visibility: 'hidden' }}
    >
      {seeds.map((seed, idx) => (
        <div
          key={`${activeProduct.id}-${seed.id}`}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          className="absolute top-0 left-0 w-[78px] h-[78px] md:w-[112px] md:h-[112px] will-change-transform"
          style={{ opacity: 0 }}
        >
          <ParticleCutoutImage
            productId={activeProduct.id}
            primary={activeProduct.cutoutImage}
            fallback={activeProduct.localCutoutImage}
          />
        </div>
      ))}
    </div>
  );
}
