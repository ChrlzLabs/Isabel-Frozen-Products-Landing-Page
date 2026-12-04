import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PRODUCT_INDEX,
  PRODUCTS,
  type SectionAnchor,
} from './data/products';
import {
  commitActiveThemeCssVars,
  productColorRegistry,
} from './data/product-colors';
import {
  CAROUSEL_SLIDE_DURATION_MS,
  wrapProductIndex,
} from './lib/carousel-math';
import {
  computeDiscoveryMetrics,
  type DiscoveryScrollMetrics,
} from './lib/discovery-math';
import { isScrollLocked, subscribeScrollLock } from './lib/scroll-lock';
import { DesktopSmoothScroller } from './lib/smooth-scroll';
import type { ProductTheme } from './lib/color-extraction';
import { GlobalSceneEngine } from './three/scene-engine';
import type {
  AnchorCProvider,
  TravellerFrameResult,
} from './three/travelling-controller';
import { CartProvider, useCart } from './context/CartContext';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useViewport } from './hooks/useViewport';
import { useScrollProgress } from './hooks/useScrollProgress';
import { CinematicIntro } from './components/CinematicIntro';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { DiscoverySection } from './components/DiscoverySection';
import { ShopSection } from './components/ShopSection';
import { CartDrawer } from './components/CartDrawer';
import { BundleBuilderSection } from './components/BundleBuilderSection';
import type { RadialRevealRequest } from './components/RadialRevealLayer';

function hasAutostartQuery(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function IsabelAppShell() {
  const { badgeCount, badgeBumpKey, openDrawer, registerCartButtonEl } =
    useCart();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GlobalSceneEngine | null>(null);
  const smoothScrollerRef = useRef<DesktopSmoothScroller | null>(null);
  const revealIdRef = useRef(0);

  // Refs for DiscoverySection & ShopSection frame sync (zero 60Hz React renders)
  const discoverySectionElRef = useRef<HTMLElement | null>(null);
  const discoveryAnchorElRef = useRef<HTMLElement | null>(null);
  const discoveryFrameSyncRef = useRef<
    ((metrics: DiscoveryScrollMetrics, vw: number, vh: number) => void) | null
  >(null);
  const shopAnchorCProviderRef = useRef<AnchorCProvider | null>(null);
  const shopFrameSyncRef = useRef<
    ((result: TravellerFrameResult) => void) | null
  >(null);

  const reducedMotion = useReducedMotion();
  const { vw, vh, isMobile, u } = useViewport();

  const [introComplete, setIntroComplete] = useState<boolean>(
    () => reducedMotion || hasAutostartQuery(),
  );
  const [scrollOverlayLocked, setScrollOverlayLocked] = useState<boolean>(() =>
    isScrollLocked(),
  );
  const [activeIndex, setActiveIndex] = useState<number>(DEFAULT_PRODUCT_INDEX);
  const activeIndexRef = useRef<number>(DEFAULT_PRODUCT_INDEX);

  const [themes, setThemes] = useState<Record<string, ProductTheme>>(() =>
    productColorRegistry.getAllThemes(),
  );
  const [revealRequest, setRevealRequest] = useState<RadialRevealRequest | null>(
    null,
  );
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const triggerRevealForIndex = useCallback(
    (index: number, slideDurationMs: number, immediate: boolean) => {
      const product = PRODUCTS[wrapProductIndex(index, PRODUCTS.length)];
      if (!product) return;
      const theme = productColorRegistry.getTheme(product.id);
      revealIdRef.current += 1;
      setRevealRequest({
        id: revealIdRef.current,
        theme,
        slideDurationMs,
        immediate,
      });
    },
    [],
  );

  // Subscribe to coordinated overlay scroll locks (Intro, Label Viewer, Cart Drawer)
  useEffect(() => {
    return subscribeScrollLock((locked) => {
      setScrollOverlayLocked(locked);
    });
  }, []);

  // Subscribe to live Canvas API K-means color extraction updates
  useEffect(() => {
    const currentProduct = PRODUCTS[activeIndexRef.current];
    if (currentProduct) {
      commitActiveThemeCssVars(productColorRegistry.getTheme(currentProduct.id));
    }

    const unsubscribe = productColorRegistry.subscribe((updatedThemes) => {
      setThemes(updatedThemes);
      const activeProd = PRODUCTS[activeIndexRef.current];
      if (!activeProd) return;
      const updatedActive = updatedThemes[activeProd.id];
      if (
        updatedActive &&
        (updatedActive.status === 'extracted' || updatedActive.status === 'verified')
      ) {
        commitActiveThemeCssVars(updatedActive);
      }
    });

    return unsubscribe;
  }, []);

  // Initialize restrained desktop smooth scrolling
  useEffect(() => {
    const scroller = new DesktopSmoothScroller();
    smoothScrollerRef.current = scroller;
    return () => {
      scroller.dispose();
      smoothScrollerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scroller = smoothScrollerRef.current;
    if (!scroller) return;
    scroller.setEnabled(!reducedMotion && !isMobile);
    scroller.setLocked(!introComplete || scrollOverlayLocked);
  }, [reducedMotion, isMobile, introComplete, scrollOverlayLocked]);

  // Skip intro immediately if reduced motion turns on
  useEffect(() => {
    if (reducedMotion && !introComplete) {
      setIntroComplete(true);
    }
  }, [reducedMotion, introComplete]);

  // Shared RAF frame callback from GlobalSceneEngine -> DiscoverySection & ShopSection DOM refs
  const handleTravellerFrame = useCallback((result: TravellerFrameResult) => {
    discoveryFrameSyncRef.current?.(
      result.metrics,
      window.innerWidth,
      window.innerHeight,
    );
    shopFrameSyncRef.current?.(result);
  }, []);

  // Initialize single persistent GlobalSceneEngine once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: GlobalSceneEngine | null = null;
    try {
      engine = new GlobalSceneEngine({
        canvas,
        onWebGLUnavailable: () => setWebglUnavailable(true),
        onSlideStart: (_fromIndex, toIndex, _dir, durationMs) => {
          triggerRevealForIndex(toIndex, durationMs, durationMs <= 0);
        },
        onActiveIndexChange: (newIndex) => {
          activeIndexRef.current = newIndex;
          setActiveIndex(newIndex);
        },
        onTravellerFrame: handleTravellerFrame,
      });
      engineRef.current = engine;

      if (discoverySectionElRef.current || discoveryAnchorElRef.current) {
        engine.setDiscoveryElements(
          discoverySectionElRef.current,
          discoveryAnchorElRef.current,
        );
      }
      if (shopAnchorCProviderRef.current) {
        engine.setAnchorCProvider(shopAnchorCProviderRef.current);
      }
    } catch {
      setWebglUnavailable(true);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [triggerRevealForIndex, handleTravellerFrame]);

  // Trigger single 1700ms 3D hero packaging entrance ONCE after intro completes/skips
  useEffect(() => {
    if (introComplete) {
      engineRef.current?.triggerHeroEntrance();
    }
  }, [introComplete]);

  // Keep engine synced with prefers-reduced-motion
  useEffect(() => {
    engineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Fallback discovery scroll sync when WebGL is unavailable
  useEffect(() => {
    if (!webglUnavailable) return;

    let rafId = 0;
    const syncFallback = () => {
      rafId = 0;
      const sectionEl = discoverySectionElRef.current;
      if (!sectionEl) return;
      const rect = sectionEl.getBoundingClientRect();
      const metrics = computeDiscoveryMetrics(
        rect.top,
        rect.height,
        window.innerHeight,
      );
      discoveryFrameSyncRef.current?.(
        metrics,
        window.innerWidth,
        window.innerHeight,
      );
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncFallback);
    };

    syncFallback();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [webglUnavailable]);

  const { activeSection } = useScrollProgress();

  const handleRegisterDiscoveryElements = useCallback(
    (sectionEl: HTMLElement | null, anchorEl: HTMLElement | null) => {
      discoverySectionElRef.current = sectionEl;
      discoveryAnchorElRef.current = anchorEl;
      engineRef.current?.setDiscoveryElements(sectionEl, anchorEl);
    },
    [],
  );

  const handleRegisterDiscoveryFrameSync = useCallback(
    (fn: (metrics: DiscoveryScrollMetrics, vw: number, vh: number) => void) => {
      discoveryFrameSyncRef.current = fn;
    },
    [],
  );

  const handleRegisterAnchorCProvider = useCallback(
    (provider: AnchorCProvider | null) => {
      shopAnchorCProviderRef.current = provider;
      engineRef.current?.setAnchorCProvider(provider);
    },
    [],
  );

  const handleRegisterShopFrameSync = useCallback(
    (fn: ((result: TravellerFrameResult) => void) | null) => {
      shopFrameSyncRef.current = fn;
    },
    [],
  );

  const handleScrollToY = useCallback(
    (targetY: number) => {
      if (smoothScrollerRef.current && !isMobile && !reducedMotion) {
        smoothScrollerRef.current.scrollToY(targetY, false);
      } else {
        window.scrollTo({
          top: targetY,
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    },
    [isMobile, reducedMotion],
  );

  // Fallback product switching when WebGL is unavailable
  const fallbackStepBy = useCallback(
    (delta: number) => {
      const next = wrapProductIndex(activeIndexRef.current + delta, PRODUCTS.length);
      activeIndexRef.current = next;
      setActiveIndex(next);
      triggerRevealForIndex(next, CAROUSEL_SLIDE_DURATION_MS, reducedMotion);
    },
    [reducedMotion, triggerRevealForIndex],
  );

  const handleStepBy = useCallback(
    (delta: number) => {
      if (engineRef.current && !webglUnavailable) {
        engineRef.current.carousel.stepBy(delta);
      } else {
        fallbackStepBy(delta);
      }
    },
    [fallbackStepBy, webglUnavailable],
  );

  const handleNext = useCallback(() => handleStepBy(1), [handleStepBy]);
  const handlePrev = useCallback(() => handleStepBy(-1), [handleStepBy]);

  const handleSelectIndex = useCallback(
    (targetIndex: number) => {
      if (engineRef.current && !webglUnavailable) {
        engineRef.current.carousel.goToProductIndex(targetIndex);
      } else {
        const wrapped = wrapProductIndex(targetIndex, PRODUCTS.length);
        if (wrapped === activeIndexRef.current) return;
        activeIndexRef.current = wrapped;
        setActiveIndex(wrapped);
        triggerRevealForIndex(wrapped, CAROUSEL_SLIDE_DURATION_MS, reducedMotion);
      }
    },
    [reducedMotion, triggerRevealForIndex, webglUnavailable],
  );

  const handleDragStart = useCallback(() => {
    engineRef.current?.carousel.beginDrag();
  }, []);

  const handleDragMove = useCallback((deltaXPx: number) => {
    engineRef.current?.carousel.updateDrag(deltaXPx);
  }, []);

  const handleDragEnd = useCallback(
    (momentumSlots: number) => {
      if (engineRef.current && !webglUnavailable) {
        engineRef.current.carousel.endDrag(momentumSlots);
      } else if (momentumSlots !== 0) {
        fallbackStepBy(Math.sign(momentumSlots));
      }
    },
    [fallbackStepBy, webglUnavailable],
  );

  const handlePickSlot = useCallback((clientX: number, clientY: number) => {
    return engineRef.current?.pickCarouselSlot(clientX, clientY) ?? null;
  }, []);

  const handleNavigate = useCallback(
    (sectionId: SectionAnchor['id']) => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      const topY = target.getBoundingClientRect().top + (window.scrollY || 0);
      handleScrollToY(topY);
    },
    [handleScrollToY],
  );

  const activeProduct = PRODUCTS[activeIndex] ?? PRODUCTS[DEFAULT_PRODUCT_INDEX];
  const activeTheme =
    themes[activeProduct.id] ?? productColorRegistry.getTheme(activeProduct.id);

  // Use Pork Tocino's measured color (or live extracted color once loaded) for intro backdrop
  const introInitialHex =
    themes[PRODUCTS[0].id]?.status === 'extracted' ||
    themes[PRODUCTS[0].id]?.status === 'verified'
      ? themes[PRODUCTS[0].id].primaryHex
      : '#3E7D0A';

  return (
    <div className="relative min-h-[100svh] w-full">
      {/* Single persistent global Three.js WebGL canvas (z-index: 2) */}
      <canvas id="gl" ref={canvasRef} data-testid="global-webgl-canvas" />

      {/* 5-second Cinematic Intro Overlay (z-index: 100) */}
      {!introComplete && (
        <CinematicIntro
          initialColorHex={introInitialHex}
          reducedMotion={reducedMotion}
          onComplete={() => setIntroComplete(true)}
        />
      )}

      {/* Fixed Navigation (z-index: 50) */}
      <Navbar
        activeSection={activeSection}
        cartCount={badgeCount}
        badgeBumpKey={badgeBumpKey}
        isMobile={isMobile}
        introComplete={introComplete}
        reducedMotion={reducedMotion}
        onNavigate={handleNavigate}
        onCartClick={openDrawer}
        onRegisterCartButton={registerCartButtonEl}
      />

      {/* Slide-over Shopping Cart Drawer (z-index: 90) */}
      <CartDrawer
        reducedMotion={reducedMotion}
        onContinueShopping={() => handleNavigate('shop')}
      />

      <main>
        {/* Section 01 — Interactive 3D Hero (#flavors) */}
        <HeroSection
          activeIndex={activeIndex}
          activeProduct={activeProduct}
          activeTheme={activeTheme}
          revealRequest={revealRequest}
          vw={vw}
          vh={vh}
          u={u}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          webglUnavailable={webglUnavailable}
          introComplete={introComplete}
          onNext={handleNext}
          onPrev={handlePrev}
          onStepBy={handleStepBy}
          onSelectIndex={handleSelectIndex}
          onDragStart={handleDragStart}
          onDragMove={handleDragMove}
          onDragEnd={handleDragEnd}
          onPickSlot={handlePickSlot}
        />

        {/* Section 02 — Pinned Travelling 3D Product Discovery (#inside, 500vh) */}
        <DiscoverySection
          activeIndex={activeIndex}
          activeProduct={activeProduct}
          activeTheme={activeTheme}
          vw={vw}
          vh={vh}
          u={u}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          webglUnavailable={webglUnavailable}
          onRegisterElements={handleRegisterDiscoveryElements}
          onRegisterFrameSync={handleRegisterDiscoveryFrameSync}
          onScrollToY={handleScrollToY}
        />

        {/* Section 03 — Interactive Shop Your Favorites (#shop) */}
        <ShopSection
          activeProductId={activeProduct.id}
          themes={themes}
          vw={vw}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          webglUnavailable={webglUnavailable}
          onRegisterAnchorCProvider={handleRegisterAnchorCProvider}
          onRegisterShopFrameSync={handleRegisterShopFrameSync}
        />

        {/* Section 04 — Interactive Build Your Own 3-Pack (#range) */}
        <BundleBuilderSection
          activeProductId={activeProduct.id}
          themes={themes}
          vw={vw}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <CartProvider>
      <IsabelAppShell />
    </CartProvider>
  );
}
