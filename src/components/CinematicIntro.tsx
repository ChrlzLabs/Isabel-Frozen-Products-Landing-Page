import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LOCAL_LOGO_URL,
  OFFICIAL_LOGO_URL,
  PRODUCTS,
  getFeaturedProducts,
} from '../data/products';
import { acquireScrollLock, releaseScrollLock } from '../lib/scroll-lock';

interface CinematicIntroProps {
  initialColorHex: string;
  reducedMotion: boolean;
  onComplete: () => void;
}

const CUTOUT_VECTORS = [
  { startX: -58, startY: -36, endX: -28, endY: -22, rotStart: -26, rotEnd: -8, z: -180 },
  { startX: 60, startY: -32, endX: 30, endY: -18, rotStart: 24, rotEnd: 7, z: -120 },
  { startX: -54, startY: 42, endX: -26, endY: 22, rotStart: -18, rotEnd: -4, z: -90 },
  { startX: 56, startY: 38, endX: 28, endY: 20, rotStart: 22, rotEnd: 6, z: -140 },
  { startX: 0, startY: -54, endX: 0, endY: -28, rotStart: -12, rotEnd: 2, z: -220 },
];

const PACKAGE_FAN = [
  { startX: -62, startY: 16, endX: -24, endY: 4, rotZ: -12, scale: 0.78, zIdx: 1 },
  { startX: -36, startY: 28, endX: -12, endY: 1, rotZ: -6, scale: 0.88, zIdx: 2 },
  { startX: 0, startY: 36, endX: 0, endY: -1, rotZ: 0, scale: 1.0, zIdx: 5 },
  { startX: 36, startY: 28, endX: 12, endY: 1, rotZ: 6, scale: 0.88, zIdx: 3 },
  { startX: 62, startY: 16, endX: 24, endY: 4, rotZ: 12, scale: 0.78, zIdx: 1 },
];

function IntroImg({
  primary,
  fallback,
  alt,
  className,
}: {
  primary: string;
  fallback: string;
  alt: string;
  className: string;
}) {
  const [src, setSrc] = useState(primary);
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== fallback) setSrc(fallback);
      }}
      className={className}
    />
  );
}

/**
 * ~5.25s Cinematic Introduction using official Isabel Frozen Products assets,
 * CSS custom properties, and Web Animations API.
 * Timeline:
 *  0.00–0.55s: Initial product color + subtle radial lighting
 *  0.55–2.50s: Product cutouts enter with depth, rotation, and scale
 *  2.50–4.00s: Five featured packages converge into a hero fan composition
 *  4.00–4.60s: Cream transition + official Isabel logo reveal (0.72 -> 1.04 -> 1.0, 380ms)
 *  4.60–5.25s: Hold logo (650ms) and dissolve cleanly into Part 01 hero entrance
 * Includes top-right Skip Intro pill, scroll lock, 9-second failsafe, and reduced-motion skip.
 */
export function CinematicIntro({
  initialColorHex,
  reducedMotion,
  onComplete,
}: CinematicIntroProps) {
  const [phase, setPhase] = useState<'glow' | 'cutouts' | 'packages' | 'logo' | 'exit'>('glow');
  const finishedRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const creamWashRef = useRef<HTMLDivElement | null>(null);
  const logoRef = useRef<HTMLDivElement | null>(null);
  const cutoutRefs = useRef<(HTMLDivElement | null)[]>([]);
  const packRefs = useRef<(HTMLDivElement | null)[]>([]);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    releaseScrollLock('cinematic-intro');
    onComplete();
  }, [onComplete]);

  // Skip immediately if reduced motion is enabled
  useEffect(() => {
    if (reducedMotion) {
      finishIntro();
    }
  }, [reducedMotion, finishIntro]);

  // Lock page scrolling during intro & release on finish/skip/unmount
  useEffect(() => {
    if (reducedMotion) return;

    acquireScrollLock('cinematic-intro');
    window.scrollTo(0, 0);

    const preventScroll = (e: Event) => {
      e.preventDefault();
    };
    const preventScrollKeys = (e: KeyboardEvent) => {
      if (
        ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' '].includes(
          e.key,
        )
      ) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        finishIntro();
      }
    };

    window.addEventListener('wheel', preventScroll, { passive: false });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('keydown', preventScrollKeys);

    // 9-second failsafe guarantees page never stays locked
    const failsafeTimer = window.setTimeout(() => {
      finishIntro();
    }, 9000);

    return () => {
      window.clearTimeout(failsafeTimer);
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('keydown', preventScrollKeys);
      releaseScrollLock('cinematic-intro');
    };
  }, [reducedMotion, finishIntro]);

  // Choreograph Web Animations API timeline
  useEffect(() => {
    if (reducedMotion) return;

    const animations: Animation[] = [];
    const timers: number[] = [];

    // Phase 2 (0.55s - 2.50s): Cutouts fly in with depth, rotation, and scale
    timers.push(
      window.setTimeout(() => {
        if (finishedRef.current) return;
        setPhase('cutouts');
        cutoutRefs.current.forEach((el, idx) => {
          if (!el) return;
          const v = CUTOUT_VECTORS[idx % CUTOUT_VECTORS.length];
          const anim = el.animate(
            [
              {
                opacity: 0,
                transform: `translate3d(${v.startX}vw, ${v.startY}vh, ${v.z}px) scale(0.55) rotate(${v.rotStart}deg)`,
              },
              {
                opacity: 0.95,
                transform: `translate3d(${v.endX}vw, ${v.endY}vh, 0px) scale(1.04) rotate(${v.rotEnd}deg)`,
                offset: 0.62,
              },
              {
                opacity: 0,
                transform: `translate3d(${v.endX * 0.4}vw, ${v.endY * 0.4}vh, 40px) scale(0.86) rotate(${v.rotEnd * 0.4}deg)`,
              },
            ],
            {
              duration: 1950,
              delay: idx * 95,
              easing: 'cubic-bezier(.22, .8, .24, 1)',
              fill: 'both',
            },
          );
          animations.push(anim);
        });
      }, 550),
    );

    // Phase 3 (2.50s - 4.00s): Five featured packages converge into composition
    timers.push(
      window.setTimeout(() => {
        if (finishedRef.current) return;
        setPhase('packages');
        packRefs.current.forEach((el, idx) => {
          if (!el) return;
          const cfg = PACKAGE_FAN[idx % PACKAGE_FAN.length];
          const anim = el.animate(
            [
              {
                opacity: 0,
                transform: `translate3d(${cfg.startX}vw, ${cfg.startY}vh, -160px) scale(${cfg.scale * 0.72}) rotate(${cfg.rotZ * 2}deg)`,
              },
              {
                opacity: 1,
                transform: `translate3d(${cfg.endX}vw, ${cfg.endY}vh, 0px) scale(${cfg.scale}) rotate(${cfg.rotZ}deg)`,
                offset: 0.58,
              },
              {
                opacity: 0,
                transform: `translate3d(${cfg.endX * 0.5}vw, ${cfg.endY - 4}vh, 60px) scale(${cfg.scale * 1.06}) rotate(${cfg.rotZ * 0.5}deg)`,
              },
            ],
            {
              duration: 1500,
              delay: idx * 65,
              easing: 'cubic-bezier(.16, 1, .3, 1)',
              fill: 'both',
            },
          );
          animations.push(anim);
        });
      }, 2500),
    );

    // Phase 4 (4.00s - 4.60s): Cream wash + Official Isabel logo reveal (0.72 -> 1.04 -> 1.0 over 380ms)
    timers.push(
      window.setTimeout(() => {
        if (finishedRef.current) return;
        setPhase('logo');

        if (creamWashRef.current) {
          const washAnim = creamWashRef.current.animate(
            [
              { opacity: 0, transform: 'scale(0.85)' },
              { opacity: 1, transform: 'scale(1)' },
            ],
            {
              duration: 420,
              easing: 'cubic-bezier(.22, .8, .24, 1)',
              fill: 'forwards',
            },
          );
          animations.push(washAnim);
        }

        if (logoRef.current) {
          const logoAnim = logoRef.current.animate(
            [
              { opacity: 0, transform: 'scale(0.72)' },
              { opacity: 1, transform: 'scale(1.04)', offset: 0.68 },
              { opacity: 1, transform: 'scale(1)' },
            ],
            {
              duration: 380,
              delay: 180,
              easing: 'cubic-bezier(.22, .8, .24, 1)',
              fill: 'forwards',
            },
          );
          animations.push(logoAnim);
        }
      }, 4000),
    );

    // Phase 5 (4.60s + 650ms hold = 5.25s): Fade out intro and release into Part 01 hero entrance
    timers.push(
      window.setTimeout(() => {
        if (finishedRef.current) return;
        setPhase('exit');
        if (rootRef.current) {
          const outAnim = rootRef.current.animate(
            [
              { opacity: 1 },
              { opacity: 0 },
            ],
            {
              duration: 360,
              easing: 'cubic-bezier(.22, .8, .24, 1)',
              fill: 'forwards',
            },
          );
          animations.push(outAnim);
          outAnim.onfinish = () => finishIntro();
        } else {
          finishIntro();
        }
      }, 5210),
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      animations.forEach((a) => a.cancel());
    };
  }, [reducedMotion, finishIntro]);

  if (reducedMotion) return null;

  const introProducts = getFeaturedProducts(PRODUCTS).slice(0, 5);

  return (
    <div
      ref={rootRef}
      data-testid="cinematic-intro"
      data-intro-phase={phase}
      role="region"
      aria-label="Isabel Frozen Products Introduction"
      className="fixed inset-0 z-[100] overflow-hidden flex items-center justify-center select-none"
      style={{
        backgroundColor: initialColorHex,
        perspective: '1100px',
      }}
    >
      {/* Subtle radial studio lighting & concentric rings (0–0.55s) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(248, 242, 234, 0.24) 0%, rgba(25, 26, 30, 0.34) 76%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(78vw,640px)] h-[min(78vw,640px)] rounded-full border border-[#F8F2EA]/20 animate-ring-enter"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(108vw,920px)] h-[min(108vw,920px)] rounded-full border border-[#F8F2EA]/12 animate-ring-enter"
        style={{ animationDelay: '110ms' }}
      />

      {/* Intro footer credit */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-10 px-6 text-center transition-opacity duration-300"
        style={{
          opacity:
            phase === 'glow' || phase === 'cutouts' || phase === 'packages'
              ? 0.85
              : 0,
        }}
      >
        <p className="font-mono-label text-[11px] sm:text-xs tracking-[0.14em] text-[#F8F2EA]">
          Isabel Frozen Products by EMG Excelente Foods Inc | Developed by: ChrlzLabs | 2026
        </p>
      </div>

      {/* Stage 2: Official meal cutouts flying in with depth & rotation */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {introProducts.map((product, idx) => (
          <div
            key={`intro-cutout-${product.id}`}
            ref={(el) => {
              cutoutRefs.current[idx] = el;
            }}
            className="absolute opacity-0 w-[min(36vw,240px)]"
          >
            <IntroImg
              primary={product.cutoutImage}
              fallback={product.localCutoutImage}
              alt=""
              className="w-full h-auto object-contain drop-shadow-[0_24px_36px_rgba(25,26,30,0.36)]"
            />
          </div>
        ))}
      </div>

      {/* Stage 3: Featured packages converging into composition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {introProducts.map((product, idx) => (
          <div
            key={`intro-pack-${product.id}`}
            ref={(el) => {
              packRefs.current[idx] = el;
            }}
            className="absolute opacity-0 flex items-center justify-center"
            style={{
              zIndex: PACKAGE_FAN[idx % PACKAGE_FAN.length].zIdx,
              width: product.packagingStyle === 'vacuum-flat' || product.packagingStyle === 'flexible-pillow'
                ? 'min(42vw, 310px)'
                : 'min(32vw, 240px)',
            }}
          >
            <IntroImg
              primary={product.frontImage}
              fallback={product.localFrontImage}
              alt=""
              className="w-full h-auto object-contain drop-shadow-[0_28px_42px_rgba(25,26,30,0.42)]"
            />
          </div>
        ))}
      </div>

      {/* Stage 4 & 5: Cream backdrop wash & Official Isabel Logo reveal */}
      <div
        ref={creamWashRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#F8F2EA] opacity-0"
      />
      <div
        ref={logoRef}
        className="relative z-10 opacity-0 flex flex-col items-center gap-3 px-6"
      >
        <IntroImg
          primary={OFFICIAL_LOGO_URL}
          fallback={LOCAL_LOGO_URL}
          alt="Isabel Excelente"
          className="w-[min(62vw,310px)] h-auto object-contain drop-shadow-[0_14px_28px_rgba(29,26,34,0.16)]"
        />
        <span className="font-mono-label text-[11px] uppercase tracking-[0.2em] text-[#1D1A22]/65">
          Frozen Products
        </span>
      </div>

      {/* Top-right Skip Intro Pill */}
      <button
        type="button"
        onClick={finishIntro}
        data-testid="skip-intro-button"
        aria-label="Skip introduction"
        className="fixed top-5 right-5 sm:top-7 sm:right-8 z-[110] h-10 px-4 rounded-full bg-[#1D1A22]/85 text-[#F8F2EA] border border-[#F8F2EA]/25 hover:bg-[#1D1A22] text-xs font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer shadow-[0_8px_24px_rgba(25,26,30,0.28)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F2EA]"
      >
        Skip Intro
      </button>
    </div>
  );
}
