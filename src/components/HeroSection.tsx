import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { PRODUCTS, formatPHP, type Product } from '../data/products';
import {
  AUTOPLAY_INTERVAL_MS,
  DRAG_THRESHOLD_PX,
  computeMomentumSlots,
} from '../lib/carousel-math';
import type { ProductTheme } from '../lib/color-extraction';
import { AnimatedProductTitle } from './AnimatedProductTitle';
import {
  RadialRevealLayer,
  type RadialRevealRequest,
} from './RadialRevealLayer';

interface HeroSectionProps {
  activeIndex: number;
  activeProduct: Product;
  activeTheme: ProductTheme;
  revealRequest: RadialRevealRequest | null;
  vw: number;
  vh: number;
  u: number;
  isMobile: boolean;
  reducedMotion: boolean;
  webglUnavailable: boolean;
  introComplete: boolean;
  onNext: () => void;
  onPrev: () => void;
  onStepBy: (delta: number) => void;
  onSelectIndex: (index: number) => void;
  onDragStart: () => void;
  onDragMove: (deltaXPx: number) => void;
  onDragEnd: (momentumSlots: number) => void;
  onPickSlot: (clientX: number, clientY: number) => number | null;
}

interface CutoutImageProps {
  product: Product;
  className: string;
}

function ResilientCutout({ product, className }: CutoutImageProps) {
  const [src, setSrc] = useState(product.cutoutImage);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setSrc(product.cutoutImage);
    setHidden(false);
  }, [product.id, product.cutoutImage]);

  if (hidden) return null;

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== product.localCutoutImage) {
          setSrc(product.localCutoutImage);
        } else {
          setHidden(true);
        }
      }}
      className={className}
    />
  );
}

function WebGLFallbackPack({ product }: { product: Product }) {
  const [src, setSrc] = useState(product.frontImage);

  useEffect(() => {
    setSrc(product.frontImage);
  }, [product.id, product.frontImage]);

  return (
    <img
      src={src}
      alt={`${product.name} ${product.weight} packaging`}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== product.localFrontImage) {
          setSrc(product.localFrontImage);
        }
      }}
      className="max-h-[46svh] w-auto object-contain drop-shadow-[0_28px_42px_rgba(25,26,30,0.34)] transition-all duration-500"
    />
  );
}

export function HeroSection({
  activeIndex,
  activeProduct,
  activeTheme,
  revealRequest,
  vw,
  vh,
  u,
  isMobile,
  reducedMotion,
  webglUnavailable,
  introComplete,
  onNext,
  onPrev,
  onStepBy,
  onSelectIndex,
  onDragStart,
  onDragMove,
  onDragEnd,
  onPickSlot,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    () => (typeof document !== 'undefined' ? !document.hidden : true),
  );
  const [isDraggingState, setIsDraggingState] = useState(false);
  const [hoverCursor, setHoverCursor] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  // Autoplay: enabled by default unless prefers-reduced-motion is active
  const [autoplayEnabled, setAutoplayEnabled] = useState(() => !reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setAutoplayEnabled(false);
    }
  }, [reducedMotion]);

  // Pause autoplay when hero visibility drops below 60%
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setHeroVisible(entry.intersectionRatio >= 0.6);
        }
      },
      { threshold: [0, 0.3, 0.6, 0.85, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Pause autoplay when tab is hidden
  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Wait for intro + 1700ms packaging entrance before starting autoplay cycle
  const [entranceReady, setEntranceReady] = useState(reducedMotion && introComplete);
  useEffect(() => {
    if (!introComplete) {
      setEntranceReady(false);
      return;
    }
    if (reducedMotion) {
      setEntranceReady(true);
      return;
    }
    const timer = window.setTimeout(() => setEntranceReady(true), 1750);
    return () => window.clearTimeout(timer);
  }, [introComplete, reducedMotion]);

  // Autoplay interval (3200ms) — resets cleanly whenever activeIndex changes manually
  useEffect(() => {
    if (
      !entranceReady ||
      !autoplayEnabled ||
      isDraggingState ||
      !heroVisible ||
      !tabVisible
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      onNext();
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [
    entranceReady,
    autoplayEnabled,
    isDraggingState,
    heroVisible,
    tabVisible,
    activeIndex,
    onNext,
  ]);

  // Keyboard navigation (Left / Right arrows)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!heroVisible) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [heroVisible, onNext, onPrev]);

  // Pointer drag + touch swipe + raycast selection state
  const pointerState = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityPxPerMs: number;
    dragging: boolean;
    lockedVertical: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityPxPerMs: 0,
    dragging: false,
    lockedVertical: false,
  });

  const lastHoverCheckRef = useRef(0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const now = performance.now();
      pointerState.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: now,
        velocityPxPerMs: 0,
        dragging: false,
        lockedVertical: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const st = pointerState.current;
      if (!st.active) {
        // Throttled raycast hover cursor check on desktop mouse move
        if (e.pointerType === 'mouse' && !webglUnavailable) {
          const now = performance.now();
          if (now - lastHoverCheckRef.current > 65) {
            lastHoverCheckRef.current = now;
            const slot = onPickSlot(e.clientX, e.clientY);
            setHoverCursor(slot !== null && slot !== 0 ? 'pointer' : 'grab');
          }
        }
        return;
      }

      if (e.pointerId !== st.pointerId || st.lockedVertical) return;

      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;

      if (!st.dragging) {
        // Allow natural vertical scrolling if touch swipe is predominantly vertical
        if (
          e.pointerType === 'touch' &&
          Math.abs(dy) > Math.abs(dx) &&
          Math.abs(dy) > DRAG_THRESHOLD_PX
        ) {
          st.lockedVertical = true;
          return;
        }
        if (Math.abs(dx) >= DRAG_THRESHOLD_PX) {
          st.dragging = true;
          setIsDraggingState(true);
          setHoverCursor('grabbing');
          onDragStart();
        }
      }

      if (st.dragging) {
        const now = performance.now();
        const dt = Math.max(4, now - st.lastTime);
        const instantVel = (e.clientX - st.lastX) / dt;
        st.velocityPxPerMs = st.velocityPxPerMs * 0.6 + instantVel * 0.4;
        st.lastX = e.clientX;
        st.lastTime = now;
        onDragMove(dx);
      }
    },
    [onDragMove, onDragStart, onPickSlot, webglUnavailable],
  );

  const finishPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const st = pointerState.current;
      if (!st.active || e.pointerId !== st.pointerId) return;

      const wasDragging = st.dragging;
      const velocity = st.velocityPxPerMs;
      st.active = false;
      st.dragging = false;
      st.lockedVertical = false;

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (wasDragging) {
        setIsDraggingState(false);
        setHoverCursor('grab');
        const momentumSlots = cancelled ? 0 : computeMomentumSlots(velocity);
        onDragEnd(momentumSlots);
      } else if (!cancelled && !webglUnavailable) {
        // Click without drag: raycast against side 3D packaging meshes
        const clickedSlot = onPickSlot(e.clientX, e.clientY);
        if (clickedSlot !== null && clickedSlot !== 0) {
          onStepBy(clickedSlot);
        }
      }
    },
    [onDragEnd, onPickSlot, onStepBy, webglUnavailable],
  );

  const isLightFg = activeTheme.foregroundHex === '#F8F2EA';
  const counterSize = Math.round(isMobile ? Math.max(92, 146 * u) : Math.max(130, 200 * u));
  const ringBase = Math.round(isMobile ? Math.min(vw * 0.88, 360) : Math.min(vw * 0.6, 560 * u));

  return (
    <section
      id="flavors"
      ref={sectionRef}
      data-testid="hero-section"
      data-active-product={activeProduct.id}
      data-active-index={activeIndex}
      data-active-hex={activeTheme.primaryHex}
      data-color-status={activeTheme.status}
      data-autoplay={autoplayEnabled ? 'on' : 'off'}
      aria-label="Isabel Frozen Products Interactive 3D Showcase"
      className="relative w-full min-h-[100svh] h-[100svh] overflow-hidden select-none"
      style={{
        backgroundColor: 'var(--flav)',
        color: activeTheme.foregroundHex,
      }}
    >
      {/* Subtle studio vignette depth synced with active extracted packaging color */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${activeTheme.glowColor} 0%, transparent 56%), radial-gradient(circle at 50% 100%, rgba(25, 26, 30, 0.24) 0%, transparent 55%)`,
        }}
      />

      {/* Signature Feathered Circular Radial Color Reveal behind #gl canvas */}
      <RadialRevealLayer request={revealRequest} reducedMotion={reducedMotion} />

      {/* Concentric Radial Rings (fade & scale in over 1100ms) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        {[1, 1.38, 1.78, 2.22].map((mult, idx) => {
          const diameter = Math.round(ringBase * mult);
          return (
            <div
              key={mult}
              className={`${introComplete ? 'animate-ring-enter' : 'opacity-0'} absolute left-1/2 top-[46%] rounded-full border transition-colors duration-500`}
              style={{
                width: `${diameter}px`,
                height: `${diameter}px`,
                borderColor: activeTheme.ringStroke,
                animationDelay: `${idx * 75}ms`,
                opacity: introComplete ? Math.max(0.18, 0.72 - idx * 0.14) : 0,
              }}
            />
          );
        })}
      </div>

      {/* Giant Outline Counter (01–05, ~200u, transparent fill, contrasting outline) */}
      <div
        aria-hidden="true"
        data-testid="hero-outline-counter"
        className="pointer-events-none absolute z-[1] transition-colors duration-500"
        style={{
          left: isMobile ? '16px' : `${Math.round(Math.max(30, 48 * u))}px`,
          top: isMobile ? '68px' : `${Math.round(Math.max(88, 102 * u))}px`,
          fontSize: `${counterSize}px`,
          color: isLightFg
            ? 'rgba(248, 242, 234, 0.56)'
            : 'rgba(29, 26, 34, 0.42)',
        }}
      >
        <span className="hero-outline-counter block">{activeProduct.number}</span>
      </div>

      {/* Floating Plated Meal Cutouts in Hero Periphery (Active Product Only) */}
      <div
        aria-hidden="true"
        data-testid="hero-cutouts-layer"
        data-cutout-product={activeProduct.id}
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        {/* Right floating cutout of the active product's cooked serving */}
        <div
          key={`cutout-main-${activeProduct.id}`}
          data-testid="hero-cutout-primary"
          className="animate-cutout-a absolute transition-all duration-700"
          style={{
            right: isMobile ? '-24px' : `${Math.round(Math.max(24, 62 * u))}px`,
            top: isMobile ? '13%' : '18%',
            width: isMobile
              ? `${Math.round(Math.min(132, vw * 0.34))}px`
              : `${Math.round(Math.max(150, 224 * u))}px`,
            opacity: isMobile ? 0.58 : 0.88,
          }}
        >
          <ResilientCutout
            product={activeProduct}
            className="w-full h-auto object-contain drop-shadow-[0_20px_30px_rgba(25,26,30,0.28)]"
          />
        </div>

        {/* Left secondary floating cutout of the same active product for atmospheric depth (desktop/tablet) */}
        {!isMobile && (
          <div
            key={`cutout-alt-${activeProduct.id}`}
            data-testid="hero-cutout-secondary"
            className="animate-cutout-b absolute transition-all duration-700"
            style={{
              left: `${Math.round(Math.max(24, 58 * u))}px`,
              bottom: `${Math.round(Math.max(168, 206 * u))}px`,
              width: `${Math.round(Math.max(120, 178 * u))}px`,
              opacity: 0.72,
            }}
          >
            <ResilientCutout
              product={activeProduct}
              className="w-full h-auto object-contain -scale-x-100 drop-shadow-[0_18px_28px_rgba(25,26,30,0.24)]"
            />
          </div>
        )}
      </div>

      {/* WebGL Unavailable Graceful 2D Packaging Fallback */}
      {webglUnavailable && (
        <div
          data-testid="webgl-fallback-stage"
          className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center pb-28"
        >
          <WebGLFallbackPack product={activeProduct} />
        </div>
      )}

      {/* Interactive Drag / Touch Swipe / Raycast Hit Layer above #gl (z-index: 3) */}
      <div
        data-testid="hero-gesture-layer"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        className="absolute inset-0 z-[3]"
        style={{
          touchAction: 'pan-y',
          cursor: hoverCursor,
        }}
      />

      {/* Hero Editorial Typography & Controls Overlay (z-index: 60 per Part 02 layering) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] mx-auto max-w-[1440px] flex flex-col items-center"
        style={{
          paddingLeft: isMobile ? '16px' : '40px',
          paddingRight: isMobile ? '16px' : '40px',
          paddingBottom: isMobile ? '72px' : `${Math.round(Math.max(24, 34 * u))}px`,
        }}
      >
        {/* Oversized Animated Archivo Black Title */}
        <div
          className={`w-full mb-2 sm:mb-3 ${introComplete ? 'animate-hero-meta' : 'opacity-0'}`}
          style={{ animationDelay: '320ms' }}
        >
          <AnimatedProductTitle
            title={activeProduct.name}
            vw={vw}
            u={u}
            foregroundHex={activeTheme.foregroundHex}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Synchronized Metadata + Controls Row */}
        <div
          className={`pointer-events-auto ${introComplete ? 'animate-hero-meta' : 'opacity-0'} w-full flex flex-wrap items-center justify-between gap-3 sm:gap-6 pt-2 border-t transition-colors duration-300`}
          style={{
            animationDelay: '460ms',
            borderColor: isLightFg
              ? 'rgba(248, 242, 234, 0.22)'
              : 'rgba(29, 26, 34, 0.18)',
          }}
        >
          {/* Left: Synchronized Crossfade Weight & PHP Price */}
          <div className="flex items-baseline gap-4 sm:gap-6">
            <div className="flex flex-col">
              <span
                className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.12em]"
                style={{ color: activeTheme.mutedForeground }}
              >
                Net Weight
              </span>
              <span
                key={`weight-${activeProduct.id}`}
                data-testid="hero-product-weight"
                className="font-mono-label text-sm sm:text-base font-medium transition-opacity duration-300"
              >
                {activeProduct.weight}
              </span>
            </div>

            <div className="flex flex-col">
              <span
                className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.12em]"
                style={{ color: activeTheme.mutedForeground }}
              >
                SRP
              </span>
              <span
                key={`price-${activeProduct.id}`}
                data-testid="hero-product-price"
                className="font-mono-label text-lg sm:text-2xl font-medium tracking-[-0.02em] transition-opacity duration-300"
              >
                {formatPHP(activeProduct.price)}
              </span>
            </div>

            {!isMobile && (
              <div className="hidden lg:flex items-center gap-1.5 pl-2 max-w-[340px] overflow-x-auto no-scrollbar">
                {PRODUCTS.map((p, idx) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectIndex(idx)}
                      aria-label={`View ${p.name}`}
                      aria-pressed={selected}
                      className="h-8 px-2 shrink-0 font-mono-label text-xs rounded-full transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        color: activeTheme.foregroundHex,
                        opacity: selected ? 1 : 0.48,
                        backgroundColor: selected
                          ? isLightFg
                            ? 'rgba(248, 242, 234, 0.18)'
                            : 'rgba(29, 26, 34, 0.12)'
                          : 'transparent',
                      }}
                    >
                      {p.number}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Autoplay Toggle, Prev/Next Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setAutoplayEnabled((prev) => !prev)}
              aria-pressed={autoplayEnabled}
              aria-label={autoplayEnabled ? 'Pause autoplay' : 'Start autoplay'}
              className="h-10 sm:h-11 px-3 sm:px-4 rounded-full border flex items-center gap-2 text-xs font-medium tracking-[-0.01em] whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                borderColor: isLightFg
                  ? 'rgba(248, 242, 234, 0.36)'
                  : 'rgba(29, 26, 34, 0.28)',
                color: activeTheme.foregroundHex,
                backgroundColor: isLightFg
                  ? 'rgba(248, 242, 234, 0.10)'
                  : 'rgba(29, 26, 34, 0.06)',
              }}
            >
              {autoplayEnabled ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{autoplayEnabled ? 'Autoplay On' : 'Autoplay Off'}</span>
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous product"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-full border flex items-center justify-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                borderColor: isLightFg
                  ? 'rgba(248, 242, 234, 0.36)'
                  : 'rgba(29, 26, 34, 0.28)',
                color: activeTheme.foregroundHex,
                backgroundColor: isLightFg
                  ? 'rgba(248, 242, 234, 0.10)'
                  : 'rgba(29, 26, 34, 0.06)',
              }}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next product"
              className="h-10 sm:h-11 px-4 sm:px-6 rounded-full flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-[-0.01em] whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(25,26,30,0.22)] transition-transform duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: isLightFg ? '#F8F2EA' : '#1D1A22',
                color: isLightFg ? '#1D1A22' : '#F8F2EA',
              }}
            >
              <span>Next</span>
              {isMobile ? (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
