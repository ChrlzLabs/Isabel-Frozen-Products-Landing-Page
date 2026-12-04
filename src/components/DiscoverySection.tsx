import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import type { Product } from '../data/products';
import type { ProductTheme } from '../lib/color-extraction';
import {
  getDiscoverySteps,
  type DiscoveryScrollMetrics,
} from '../lib/discovery-math';
import { ParticleStormLayer } from './ParticleStormLayer';
import { LabelViewerModal } from './LabelViewerModal';

interface DiscoverySectionProps {
  activeIndex: number;
  activeProduct: Product;
  activeTheme: ProductTheme;
  vw: number;
  vh: number;
  u: number;
  isMobile: boolean;
  reducedMotion: boolean;
  webglUnavailable: boolean;
  onRegisterElements: (
    sectionEl: HTMLElement | null,
    anchorEl: HTMLElement | null,
  ) => void;
  onRegisterFrameSync: (
    fn: (metrics: DiscoveryScrollMetrics, vw: number, vh: number) => void,
  ) => void;
  onScrollToY: (y: number) => void;
}

function WebGLFallbackDiscoveryPack({
  product,
  step,
  reducedMotion,
}: {
  product: Product;
  step: 0 | 1 | 2 | 3;
  reducedMotion: boolean;
}) {
  const showBack = step === 1;
  const [frontSrc, setFrontSrc] = useState(product.frontImage);
  const [backSrc, setBackSrc] = useState(product.backImage);

  useEffect(() => {
    setFrontSrc(product.frontImage);
    setBackSrc(product.backImage);
  }, [product]);

  return (
    <div
      data-testid="discovery-webgl-fallback"
      className="relative w-full h-full flex items-center justify-center"
      style={{ perspective: '1000px' }}
    >
      <div
        className="relative w-full h-full flex items-center justify-center"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateZ(14deg) rotateY(${showBack ? 180 : 0}deg)`,
          transition: reducedMotion
            ? 'none'
            : 'transform 720ms cubic-bezier(.37, 0, .63, 1)',
        }}
      >
        <img
          src={frontSrc}
          alt={`${product.name} front packaging`}
          referrerPolicy="no-referrer"
          onError={() => {
            if (frontSrc !== product.localFrontImage) {
              setFrontSrc(product.localFrontImage);
            }
          }}
          className="absolute max-w-full max-h-full object-contain drop-shadow-[0_26px_38px_rgba(25,26,30,0.34)]"
          style={{ backfaceVisibility: 'hidden' }}
        />
        <img
          src={backSrc}
          alt={`${product.name} back packaging label`}
          referrerPolicy="no-referrer"
          onError={() => {
            if (backSrc !== product.localBackImage) {
              setBackSrc(product.localBackImage);
            }
          }}
          className="absolute max-w-full max-h-full object-contain drop-shadow-[0_26px_38px_rgba(25,26,30,0.34)]"
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        />
      </div>
    </div>
  );
}

/**
 * Section 02 — Discover Isabel (#inside, 500vh pinned sticky showcase).
 * Layering:
 *  - Below canvas (z-[1]): primary measured product background, storm darkening overlay,
 *    oversized outlined step number, and transparent inBar anchor rect.
 *  - Global WebGL canvas (#gl, z-[2]): single persistent travelling 3D product mesh.
 *  - Fixed discovery front layer (inFront, z-[3]): headline, caption, 4 circular step
 *    controls, label viewer trigger, and 20-particle food cutout storm.
 */
export function DiscoverySection({
  activeIndex,
  activeProduct,
  activeTheme,
  vw,
  vh,
  u,
  isMobile,
  reducedMotion,
  webglUnavailable,
  onRegisterElements,
  onRegisterFrameSync,
  onScrollToY,
}: DiscoverySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pinRef = useRef<HTMLDivElement | null>(null);
  const inBarRef = useRef<HTMLDivElement | null>(null);
  const inFrontRef = useRef<HTMLDivElement | null>(null);
  const stormDarkenRef = useRef<HTMLDivElement | null>(null);
  const outlineNumRef = useRef<HTMLDivElement | null>(null);
  const frontTextGroupRef = useRef<HTMLDivElement | null>(null);
  const textSwapWrapRef = useRef<HTMLDivElement | null>(null);
  const particleUpdaterRef = useRef<((q: number, vw: number, vh: number) => void) | null>(null);

  const [currentStep, setCurrentStep] = useState<0 | 1 | 2 | 3>(0);
  const [displayedStep, setDisplayedStep] = useState<0 | 1 | 2 | 3>(0);
  const [labelModalOpen, setLabelModalOpen] = useState(false);

  const currentStepRef = useRef<0 | 1 | 2 | 3>(0);
  const displayedStepRef = useRef<0 | 1 | 2 | 3>(0);
  const activeTextAnimRef = useRef<Animation | null>(null);
  const steps = useMemo(() => getDiscoverySteps(activeProduct), [activeProduct]);
  const displayedContent = steps[displayedStep] ?? steps[0];

  // Register section (#inside) & inBar anchor elements with GlobalSceneEngine
  useEffect(() => {
    onRegisterElements(sectionRef.current, inBarRef.current);
    return () => onRegisterElements(null, null);
  }, [onRegisterElements]);

  // Headline & caption swap choreography:
  // Move up 10px & fade out over 240ms -> swap content -> rise from 14px below & fade in over 460ms
  useEffect(() => {
    if (currentStep === displayedStepRef.current) return;
    const el = textSwapWrapRef.current;

    if (reducedMotion || !el) {
      activeTextAnimRef.current?.cancel();
      activeTextAnimRef.current = null;
      displayedStepRef.current = currentStep;
      setDisplayedStep(currentStep);
      return;
    }

    let cancelled = false;
    activeTextAnimRef.current?.cancel();
    const outAnim = el.animate(
      [
        { opacity: 1, transform: 'translate3d(0, 0px, 0)' },
        { opacity: 0, transform: 'translate3d(0, -10px, 0)' },
      ],
      {
        duration: 240,
        easing: 'cubic-bezier(.22, .8, .24, 1)',
        fill: 'forwards',
      },
    );
    activeTextAnimRef.current = outAnim;

    const swapTimer = window.setTimeout(() => {
      if (cancelled) return;
      displayedStepRef.current = currentStep;
      setDisplayedStep(currentStep);
      const inAnim = el.animate(
        [
          { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0px, 0)' },
        ],
        {
          duration: 460,
          easing: 'cubic-bezier(.16, 1, .3, 1)',
          fill: 'forwards',
        },
      );
      activeTextAnimRef.current = inAnim;
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(swapTimer);
      outAnim.cancel();
    };
  }, [currentStep, reducedMotion]);

  const registerParticleUpdater = useCallback(
    (fn: (q: number, vw: number, vh: number) => void) => {
      particleUpdaterRef.current = fn;
    },
    [],
  );

  // Sync inFront fixed layer, storm darkening, outline fade, and particle storm directly in RAF
  useEffect(() => {
    onRegisterFrameSync((metrics: DiscoveryScrollMetrics, frameVw: number, frameVh: number) => {
      if (metrics.step !== currentStepRef.current) {
        currentStepRef.current = metrics.step;
        setCurrentStep(metrics.step);
      }

      const sectionEl = sectionRef.current;
      const pinEl = pinRef.current;
      const frontEl = inFrontRef.current;

      if (sectionEl) {
        sectionEl.setAttribute('data-discovery-step', String(metrics.step + 1));
        sectionEl.setAttribute('data-discovery-p', metrics.p.toFixed(3));
        sectionEl.setAttribute('data-discovery-q', metrics.q.toFixed(3));
        sectionEl.setAttribute('data-discovery-p1', metrics.p1.toFixed(3));
      }

      // Sync fixed inFront layer with sticky .pin vertical position and viewport intersection
      if (frontEl && pinEl) {
        if (metrics.isIntersecting) {
          const pinRect = pinEl.getBoundingClientRect();
          frontEl.style.display = 'block';
          frontEl.style.transform = `translate3d(0, ${pinRect.top.toFixed(1)}px, 0)`;
          frontEl.style.opacity = String(
            Math.max(0, Math.min(1, 1 - metrics.exitProgress * 1.35)),
          );
        } else {
          frontEl.style.display = 'none';
        }
      }

      // Darken active product background during final 24% storm (q)
      if (stormDarkenRef.current) {
        const darkenOpacity = reducedMotion ? 0 : Math.min(0.76, metrics.q * 0.85);
        stormDarkenRef.current.style.opacity = darkenOpacity.toFixed(3);
      }

      // Fade discovery headline & outline number during storm (q)
      const stormTextFade = reducedMotion
        ? 1
        : Math.max(0, 1 - metrics.q * 2.4);

      if (outlineNumRef.current) {
        outlineNumRef.current.style.opacity = stormTextFade.toFixed(3);
      }
      if (frontTextGroupRef.current) {
        frontTextGroupRef.current.style.opacity = stormTextFade.toFixed(3);
      }

      // Drive 20-particle cutout wave
      particleUpdaterRef.current?.(metrics.q, frameVw, frameVh);
    });
  }, [onRegisterFrameSync, reducedMotion]);

  // Navigate to a specific discovery step's scroll position
  const handleSelectStep = useCallback(
    (stepIndex: 0 | 1 | 2 | 3) => {
      const sectionEl = sectionRef.current;
      if (!sectionEl) return;
      const targetStep = steps[stepIndex];
      if (!targetStep) return;

      const sectionTopDoc =
        sectionEl.getBoundingClientRect().top + (window.scrollY || 0);
      const scrollable = Math.max(1, sectionEl.offsetHeight - window.innerHeight);
      const targetY = sectionTopDoc + targetStep.scrollTargetP * scrollable;
      onScrollToY(targetY);
    },
    [onScrollToY, steps],
  );

  // Responsive reference sizing:
  // Desktop 1440×900 -> inBar ~378×583px, outline number ~310u, headline ~64u
  // Mobile 390×780   -> headline ~40px, outline number ~210px, safe clearance above bottom nav pill
  const mobileScale = Math.min(vw / 390, vh / 780);
  const inBarWidth = isMobile
    ? Math.round(Math.min(vw * 0.62, 236 * mobileScale))
    : Math.round(378 * u);
  const inBarHeight = isMobile
    ? Math.round(Math.min(vh * 0.38, 310 * mobileScale))
    : Math.round(583 * u);

  const outlineNumberSize = isMobile
    ? Math.round(Math.max(165, Math.min(210, 210 * mobileScale)))
    : Math.round(Math.max(220, 320 * u));

  const headlineSize = isMobile
    ? Math.round(Math.max(30, Math.min(40, 40 * mobileScale)))
    : Math.round(Math.max(44, Math.min(72, 66 * u)));

  const isLightFg = activeTheme.foregroundHex === '#F8F2EA';

  return (
    <>
      <section
        id="inside"
        ref={sectionRef}
        data-testid="discovery-section"
        data-discovery-step={currentStep + 1}
        aria-label="Discover Isabel Frozen Products"
        className="relative w-full"
        style={{
          height: '500vh',
          backgroundColor: activeTheme.primaryHex,
          color: activeTheme.foregroundHex,
        }}
      >
        {/* Sticky 100svh viewport */}
        <div ref={pinRef} className="pin w-full">
          {/* Below-canvas ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${activeTheme.glowColor} 0%, transparent 58%), radial-gradient(circle at 50% 100%, rgba(25, 26, 30, 0.22) 0%, transparent 56%)`,
            }}
          />

          {/* Subtle framing concentric ring behind the travelling 3D product */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
            style={{
              width: isMobile
                ? `${Math.round(Math.min(vw * 0.84, 330))}px`
                : `${Math.round(540 * u)}px`,
              height: isMobile
                ? `${Math.round(Math.min(vw * 0.84, 330))}px`
                : `${Math.round(540 * u)}px`,
              borderColor: activeTheme.ringStroke,
            }}
          />

          {/* Storm darkening layer during final 24% q */}
          <div
            ref={stormDarkenRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#141318]"
            style={{ opacity: 0 }}
          />

          {/* Oversized outlined step number (below #gl canvas) */}
          <div
            ref={outlineNumRef}
            aria-hidden="true"
            data-testid="discovery-outline-number"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <span
              className="hero-outline-counter block select-none"
              style={{
                fontSize: `${outlineNumberSize}px`,
                color: isLightFg
                  ? 'rgba(248, 242, 234, 0.28)'
                  : 'rgba(29, 26, 34, 0.22)',
                transform: isMobile
                  ? 'translate3d(0, -14%, 0)'
                  : 'translate3d(0, -2%, 0)',
              }}
            >
              {displayedContent.numberLabel}
            </span>
          </div>

          {/* Transparent Discovery Anchor (inBar) measured via getBoundingClientRect() */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{
              paddingTop: isMobile ? '28px' : '0px',
              paddingBottom: isMobile ? '78px' : '0px',
            }}
          >
            <div
              id="inBar"
              ref={inBarRef}
              data-testid="discovery-inbar"
              className="relative flex items-center justify-center"
              style={{
                width: `${inBarWidth}px`,
                height: `${inBarHeight}px`,
              }}
            >
              {webglUnavailable && (
                <WebGLFallbackDiscoveryPack
                  product={activeProduct}
                  step={currentStep}
                  reducedMotion={reducedMotion}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Fixed Discovery Front Layer (inFront, z-index: 3 — above #gl z-index: 2) */}
      <div
        id="inFront"
        ref={inFrontRef}
        data-testid="discovery-infront"
        className="fixed inset-x-0 top-0 h-[100svh] z-[3] pointer-events-none overflow-hidden"
        style={{
          display: 'none',
          color: activeTheme.foregroundHex,
        }}
      >
        {/* 20-particle food cutout storm layer (100% active product only) */}
        <ParticleStormLayer
          key={activeProduct.id}
          activeProduct={activeProduct}
          reducedMotion={reducedMotion}
          registerUpdater={registerParticleUpdater}
        />

        {/* Editorial Headline, Caption, Label Viewer Trigger & 4 Step Controls */}
        <div
          ref={frontTextGroupRef}
          className="relative h-full w-full mx-auto max-w-[1440px]"
        >
          {!isMobile ? (
            /* Desktop 1440×900 layout: Left headline + caption, Right 4 circular step buttons */
            <div className="h-full w-full px-10 lg:px-14 flex items-center justify-between gap-8">
              <div
                ref={textSwapWrapRef}
                className="max-w-[34vw] xl:max-w-[440px] flex flex-col items-start gap-4"
              >
                <p
                  className="font-mono-label text-xs uppercase tracking-[0.16em]"
                  style={{ color: activeTheme.mutedForeground }}
                >
                  Step {displayedContent.numberLabel} / 04 · {activeProduct.name}
                </p>
                <h2
                  data-testid="discovery-headline"
                  className="font-display uppercase tracking-[-0.03em] leading-[0.96] text-balance"
                  style={{ fontSize: `${headlineSize}px` }}
                >
                  {displayedContent.headline}
                </h2>
                <p
                  data-testid="discovery-caption"
                  className="font-mono-label text-sm sm:text-[15px] leading-relaxed max-w-sm"
                  style={{ color: activeTheme.mutedForeground }}
                >
                  {displayedContent.caption}
                </p>

                <button
                  type="button"
                  onClick={() => setLabelModalOpen(true)}
                  data-testid="inspect-label-button"
                  className="pointer-events-auto mt-2 h-10 px-4 rounded-full border flex items-center gap-2 text-xs font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    borderColor: isLightFg
                      ? 'rgba(248, 242, 234, 0.38)'
                      : 'rgba(29, 26, 34, 0.30)',
                    backgroundColor: isLightFg
                      ? 'rgba(248, 242, 234, 0.12)'
                      : 'rgba(29, 26, 34, 0.08)',
                    color: activeTheme.foregroundHex,
                  }}
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {displayedContent.showsBackLabel
                      ? 'Enlarge Back Label'
                      : 'Inspect Original Label'}
                  </span>
                </button>
              </div>

              {/* Right: Four Circular Step Controls */}
              <div
                role="group"
                aria-label="Discovery steps"
                className="pointer-events-auto flex flex-col items-center gap-3"
              >
                {steps.map((s) => {
                  const isActive = currentStep === s.stepIndex;
                  return (
                    <button
                      key={s.numberLabel}
                      type="button"
                      onClick={() => handleSelectStep(s.stepIndex)}
                      aria-label={`Go to step ${s.numberLabel}: ${s.headline}`}
                      aria-current={isActive ? 'step' : undefined}
                      data-testid={`discovery-step-btn-${s.stepIndex + 1}`}
                      className="h-12 w-12 rounded-full border font-mono-label text-xs font-medium flex items-center justify-center cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        borderColor: isActive
                          ? activeTheme.foregroundHex
                          : isLightFg
                            ? 'rgba(248, 242, 234, 0.35)'
                            : 'rgba(29, 26, 34, 0.28)',
                        backgroundColor: isActive
                          ? activeTheme.foregroundHex
                          : isLightFg
                            ? 'rgba(248, 242, 234, 0.10)'
                            : 'rgba(29, 26, 34, 0.06)',
                        color: isActive
                          ? isLightFg
                            ? '#1D1A22'
                            : '#F8F2EA'
                          : activeTheme.foregroundHex,
                        transform: isActive ? 'scale(1.08)' : 'scale(1)',
                      }}
                    >
                      {s.numberLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Mobile 390×780 layout: Top headline, center 3D product, bottom caption + horizontal 4 step controls above bottom nav pill */
            <div
              className="h-full w-full px-5 flex flex-col justify-between"
              style={{
                paddingTop: '68px',
                paddingBottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
              }}
            >
              <div ref={textSwapWrapRef} className="flex flex-col items-start gap-1.5">
                <p
                  className="font-mono-label text-[11px] uppercase tracking-[0.14em]"
                  style={{ color: activeTheme.mutedForeground }}
                >
                  Step {displayedContent.numberLabel} / 04 · {activeProduct.name}
                </p>
                <h2
                  data-testid="discovery-headline"
                  className="font-display uppercase tracking-[-0.03em] leading-[0.98]"
                  style={{ fontSize: `${headlineSize}px` }}
                >
                  {displayedContent.headline}
                </h2>
              </div>

              <div className="flex flex-col items-center gap-3">
                <p
                  data-testid="discovery-caption"
                  className="font-mono-label text-xs text-center leading-relaxed max-w-[320px]"
                  style={{ color: activeTheme.mutedForeground }}
                >
                  {displayedContent.caption}
                </p>

                <div className="pointer-events-auto flex items-center justify-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Discovery steps"
                    className="flex items-center gap-2"
                  >
                    {steps.map((s) => {
                      const isActive = currentStep === s.stepIndex;
                      return (
                        <button
                          key={s.numberLabel}
                          type="button"
                          onClick={() => handleSelectStep(s.stepIndex)}
                          aria-label={`Go to step ${s.numberLabel}: ${s.headline}`}
                          aria-current={isActive ? 'step' : undefined}
                          data-testid={`discovery-step-btn-${s.stepIndex + 1}`}
                          className="h-11 w-11 rounded-full border font-mono-label text-xs font-medium flex items-center justify-center cursor-pointer transition-all duration-200"
                          style={{
                            borderColor: isActive
                              ? activeTheme.foregroundHex
                              : isLightFg
                                ? 'rgba(248, 242, 234, 0.38)'
                                : 'rgba(29, 26, 34, 0.28)',
                            backgroundColor: isActive
                              ? activeTheme.foregroundHex
                              : isLightFg
                                ? 'rgba(248, 242, 234, 0.12)'
                                : 'rgba(29, 26, 34, 0.08)',
                            color: isActive
                              ? isLightFg
                                ? '#1D1A22'
                                : '#F8F2EA'
                              : activeTheme.foregroundHex,
                          }}
                        >
                          {s.numberLabel}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setLabelModalOpen(true)}
                    aria-label="Inspect original product label"
                    data-testid="inspect-label-button"
                    className="h-11 w-11 rounded-full border flex items-center justify-center cursor-pointer"
                    style={{
                      borderColor: isLightFg
                        ? 'rgba(248, 242, 234, 0.38)'
                        : 'rgba(29, 26, 34, 0.28)',
                      backgroundColor: isLightFg
                        ? 'rgba(248, 242, 234, 0.12)'
                        : 'rgba(29, 26, 34, 0.08)',
                      color: activeTheme.foregroundHex,
                    }}
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Accessible Enlarged Original Label Viewer */}
      {labelModalOpen && (
        <LabelViewerModal
          product={activeProduct}
          initialSide={displayedContent.showsBackLabel ? 'back' : 'front'}
          onClose={() => setLabelModalOpen(false)}
        />
      )}
    </>
  );
}
