import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  PRODUCTS,
  formatPHP,
  getActiveProducts,
  type Product,
} from '../data/products';
import { productColorRegistry } from '../data/product-colors';
import type { ProductTheme } from '../lib/color-extraction';
import { computeShopDesktopColumns } from '../lib/bundle-math';
import {
  POKE_DURATION_MS,
  computeAnchorCVisibility,
  computeCardTilt,
  computeContainedPackagingRect,
  computeShopTransitionP3,
  evaluatePokeSquash,
} from '../lib/shop-math';
import { launchFlyToCartAnimation } from '../lib/fly-to-cart';
import type {
  AnchorCProvider,
  AnchorCRect,
  TravellerFrameResult,
} from '../three/travelling-controller';
import { useCart } from '../context/CartContext';

interface CardInteractionState {
  rotXRad: number;
  rotYRad: number;
  hovered: boolean;
  pressed: boolean;
  pokeStartMs: number;
}

interface ShopSectionProps {
  activeProductId: string;
  themes: Record<string, ProductTheme>;
  vw: number;
  isMobile: boolean;
  reducedMotion: boolean;
  webglUnavailable: boolean;
  onRegisterAnchorCProvider: (provider: AnchorCProvider | null) => void;
  onRegisterShopFrameSync: (
    fn: ((result: TravellerFrameResult) => void) | null,
  ) => void;
}

function ShopProductImage({
  product,
  imgRef,
}: {
  product: Product;
  imgRef: (el: HTMLImageElement | null) => void;
}) {
  const [src, setSrc] = useState(product.frontImage);

  useEffect(() => {
    setSrc(product.frontImage);
  }, [product.frontImage]);

  return (
    <img
      ref={imgRef}
      src={src}
      alt={product.name}
      data-testid={`shop-card-img-${product.id}`}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== product.localFrontImage) {
          setSrc(product.localFrontImage);
        }
      }}
      className="max-h-full max-w-full w-auto h-auto object-contain select-none pointer-events-none transition-opacity duration-150 drop-shadow-[0_14px_22px_rgba(25,26,30,0.22)]"
      style={{ opacity: 1 }}
    />
  );
}

/**
 * Section 03 — Interactive Shop ("SHOP YOUR FAVORITES", #shop).
 * - Cream editorial background (#F8F2EA) with mask-rise Archivo Black heading
 * - Dynamic registry-driven column grid on desktop, horizontal scroll-snap strip on mobile (<= 820px)
 * - Measured packaging-color card surfaces with contrast-safe typography
 * - Fine-pointer 3D hover tilt & 500ms poke squash synchronized with the persistent Anchor C 3D traveller
 * - Circular 44px '+' button committing immediately to CartContext + 900ms curved fly-to-cart
 */
export function ShopSection({
  activeProductId,
  themes,
  vw,
  isMobile,
  reducedMotion,
  webglUnavailable,
  onRegisterAnchorCProvider,
  onRegisterShopFrameSync,
}: ShopSectionProps) {
  const { addProduct, getCartTargetRect } = useCart();

  const sectionRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const imgRefs = useRef<Record<string, HTMLImageElement | null>>({});
  const interactionMapRef = useRef<Record<string, CardInteractionState>>({});

  // Track which card is currently visually owned by the persistent 3D traveller
  const ownedProductIdRef = useRef<string | null>(null);

  // Mobile strip auto-center guards: auto-center ONCE per traversal entry; never fight manual scroll
  const hasAutoCenteredRef = useRef(false);
  const userTouchedStripRef = useRef(false);
  const activeProductIdRef = useRef(activeProductId);
  activeProductIdRef.current = activeProductId;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const webglUnavailableRef = useRef(webglUnavailable);
  webglUnavailableRef.current = webglUnavailable;

  const [headingRevealed, setHeadingRevealed] = useState(reducedMotion);

  // Reveal heading mask-rise at ~18% visibility
  useEffect(() => {
    if (reducedMotion) {
      setHeadingRevealed(true);
      return;
    }

    const sectionEl = sectionRef.current;
    if (!sectionEl || typeof IntersectionObserver === 'undefined') {
      setHeadingRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.16) {
            setHeadingRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: [0, 0.16, 0.25] },
    );

    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const getInteraction = useCallback((productId: string): CardInteractionState => {
    let state = interactionMapRef.current[productId];
    if (!state) {
      state = {
        rotXRad: 0,
        rotYRad: 0,
        hovered: false,
        pressed: false,
        pokeStartMs: -1,
      };
      interactionMapRef.current[productId] = state;
    }
    return state;
  }, []);

  const applyCardTransform = useCallback(
    (productId: string) => {
      const cardEl = cardRefs.current[productId];
      if (!cardEl) return;
      const state = getInteraction(productId);
      if (reducedMotionRef.current) {
        cardEl.style.transform = '';
        cardEl.style.boxShadow = '';
        return;
      }

      const rotXDeg = (state.rotXRad * 180) / Math.PI;
      const rotYDeg = (state.rotYRad * 180) / Math.PI;
      const liftY = state.hovered ? -8 : 0;
      const scale = state.pressed ? 0.97 : 1;

      if (!state.hovered && !state.pressed) {
        cardEl.style.transform = 'translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) scale(1)';
        cardEl.style.boxShadow = '0 12px 26px -18px rgba(40, 30, 20, 0.22)';
      } else {
        cardEl.style.transform = `translate3d(0px, ${liftY}px, 0px) rotateX(${rotXDeg.toFixed(2)}deg) rotateY(${rotYDeg.toFixed(2)}deg) scale(${scale})`;
        cardEl.style.boxShadow = '0 24px 40px -18px rgba(40, 30, 20, 0.35)';
      }
    },
    [getInteraction],
  );

  // Restore all flat packaging <img> elements whenever WebGL becomes unavailable
  useEffect(() => {
    if (webglUnavailable) {
      ownedProductIdRef.current = null;
      for (const product of PRODUCTS) {
        const img = imgRefs.current[product.id];
        if (img) img.style.opacity = '1';
        const card = cardRefs.current[product.id];
        if (card) card.setAttribute('data-traveller-owned', 'false');
      }
    }
  }, [webglUnavailable]);

  // Register Anchor C Provider (called every RAF frame by ProductTraveller)
  useEffect(() => {
    const provider: AnchorCProvider = (
      productId: string,
      nowMs: number,
      activeHeightRatio: number,
    ): AnchorCRect | null => {
      const sectionEl = sectionRef.current;
      const slotEl = slotRefs.current[productId];
      if (!sectionEl || !slotEl) return null;

      const vh = window.innerHeight || 900;
      const vwNow = window.innerWidth || 1440;
      const sectionRect = sectionEl.getBoundingClientRect();
      const p3 = computeShopTransitionP3(sectionRect.top, vh);

      // Untransformed layout size + live center (captures hover lift + scroll without tilt distortion)
      const liveRect = slotEl.getBoundingClientRect();
      const centerX = liveRect.left + liveRect.width / 2;
      const centerY = liveRect.top + liveRect.height / 2;
      const untransformedW = slotEl.offsetWidth || liveRect.width;
      const untransformedH = slotEl.offsetHeight || liveRect.height;

      const contained = computeContainedPackagingRect(
        {
          left: centerX - untransformedW / 2,
          top: centerY - untransformedH / 2,
          width: untransformedW,
          height: untransformedH,
        },
        activeHeightRatio,
      );

      // Compute visibility & clipping bounds (mobile horizontal strip OR desktop shop section)
      const stripEl = stripRef.current;
      const stripRect = stripEl?.getBoundingClientRect();
      const rangeEl = document.getElementById('range');
      const rangeTop = rangeEl ? rangeEl.getBoundingClientRect().top : vh;

      const clipBounds = {
        left: isMobileRef.current && stripRect ? Math.max(0, stripRect.left) : 0,
        right:
          isMobileRef.current && stripRect
            ? Math.min(vwNow, stripRect.right)
            : vwNow,
        top: Math.max(0, sectionRect.top),
        bottom: Math.min(vh, sectionRect.bottom, rangeTop),
      };

      const { opacity: baseVisibility } = computeAnchorCVisibility(
        contained,
        clipBounds,
        vh,
      );

      // Ensure 3D traveller is completely hidden whenever #range dominates the viewport
      const rangeDominanceFade =
        rangeTop < vh * 0.45
          ? Math.max(0, Math.min(1, (rangeTop - vh * 0.18) / (vh * 0.27)))
          : 1;
      const visibilityOpacity = baseVisibility * rangeDominanceFade;

      const state = getInteraction(productId);
      const poke =
        !reducedMotionRef.current && state.pokeStartMs >= 0
          ? evaluatePokeSquash(nowMs - state.pokeStartMs)
          : { scaleX: 1, scaleY: 1, active: false };
      if (!poke.active && state.pokeStartMs >= 0 && nowMs - state.pokeStartMs >= POKE_DURATION_MS) {
        state.pokeStartMs = -1;
      }

      return {
        left: contained.left,
        top: contained.top,
        width: contained.width,
        height: contained.height,
        progress: p3,
        rotXRad: reducedMotionRef.current ? 0 : state.rotXRad,
        rotYRad: reducedMotionRef.current ? 0 : state.rotYRad,
        pokeScaleX: poke.scaleX,
        pokeScaleY: poke.scaleY,
        pressScale: !reducedMotionRef.current && state.pressed ? 0.97 : 1,
        visibilityOpacity,
      };
    };

    onRegisterAnchorCProvider(provider);
    return () => onRegisterAnchorCProvider(null);
  }, [getInteraction, onRegisterAnchorCProvider]);

  // Register zero-render 60fps sync for flat <img> handoff & one-shot mobile strip centering
  useEffect(() => {
    const syncFrame = (result: TravellerFrameResult) => {
      // 1. Update flat <img> ownership strictly on state transitions
      const nextOwned =
        !webglUnavailableRef.current && result.travellerOwnsShopCard
          ? result.ownedShopProductId
          : null;

      if (nextOwned !== ownedProductIdRef.current) {
        const prevOwned = ownedProductIdRef.current;
        if (prevOwned) {
          const prevImg = imgRefs.current[prevOwned];
          if (prevImg) prevImg.style.opacity = '1';
          const prevCard = cardRefs.current[prevOwned];
          if (prevCard) prevCard.setAttribute('data-traveller-owned', 'false');
        }
        if (nextOwned) {
          const nextImg = imgRefs.current[nextOwned];
          if (nextImg) nextImg.style.opacity = '0';
          const nextCard = cardRefs.current[nextOwned];
          if (nextCard) nextCard.setAttribute('data-traveller-owned', 'true');
        }
        ownedProductIdRef.current = nextOwned;
      }

      // 2. Mobile horizontal strip: auto-center active traveller's card ONCE on traversal entry
      if (isMobileRef.current) {
        if (result.shopProgressP3 < 0.05) {
          hasAutoCenteredRef.current = false;
          userTouchedStripRef.current = false;
        } else if (
          result.shopProgressP3 >= 0.25 &&
          !hasAutoCenteredRef.current &&
          !userTouchedStripRef.current
        ) {
          hasAutoCenteredRef.current = true;
          const stripEl = stripRef.current;
          const targetCard = cardRefs.current[activeProductIdRef.current];
          if (stripEl && targetCard) {
            const stripRect = stripEl.getBoundingClientRect();
            const cardRect = targetCard.getBoundingClientRect();
            const cardCenterInStrip =
              cardRect.left - stripRect.left + stripEl.scrollLeft + cardRect.width / 2;
            const targetScrollLeft = cardCenterInStrip - stripEl.clientWidth / 2;
            stripEl.scrollTo({
              left: Math.max(0, targetScrollLeft),
              behavior: reducedMotionRef.current ? 'auto' : 'smooth',
            });
          }
        }
      }
    };

    onRegisterShopFrameSync(syncFrame);
    return () => {
      onRegisterShopFrameSync(null);
      for (const product of PRODUCTS) {
        const img = imgRefs.current[product.id];
        if (img) img.style.opacity = '1';
      }
      ownedProductIdRef.current = null;
    };
  }, [onRegisterShopFrameSync]);

  // Trigger 500ms poke squash (synchronized on 3D traveller OR WAAPI on flat <img>)
  const triggerPoke = useCallback(
    (productId: string) => {
      if (reducedMotionRef.current) return;
      const state = getInteraction(productId);
      state.pokeStartMs = performance.now();

      const isOwnedBy3D =
        ownedProductIdRef.current === productId && !webglUnavailableRef.current;

      if (!isOwnedBy3D) {
        const imgEl = imgRefs.current[productId];
        if (imgEl && typeof imgEl.animate === 'function') {
          imgEl.animate(
            [
              { transform: 'scale(1, 1)' },
              { transform: 'scale(1.06, 0.93)', offset: 0.3 },
              { transform: 'scale(0.97, 1.04)', offset: 0.6 },
              { transform: 'scale(1, 1)' },
            ],
            {
              duration: POKE_DURATION_MS,
              easing: 'ease-in-out',
            },
          );
        }
      }
    },
    [getInteraction],
  );

  const handleCardPointerMove = useCallback(
    (productId: string, e: React.PointerEvent<HTMLElement>) => {
      if (reducedMotionRef.current || e.pointerType !== 'mouse') return;
      const cardEl = cardRefs.current[productId];
      if (!cardEl) return;
      const rect = cardEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      const tilt = computeCardTilt(normX, normY);

      const state = getInteraction(productId);
      state.hovered = true;
      state.rotXRad = tilt.rotXRad;
      state.rotYRad = tilt.rotYRad;
      applyCardTransform(productId);
    },
    [applyCardTransform, getInteraction],
  );

  const handleCardPointerLeave = useCallback(
    (productId: string) => {
      const state = getInteraction(productId);
      state.hovered = false;
      state.pressed = false;
      state.rotXRad = 0;
      state.rotYRad = 0;
      applyCardTransform(productId);
    },
    [applyCardTransform, getInteraction],
  );

  const handleCardPointerDown = useCallback(
    (productId: string, e: React.PointerEvent<HTMLElement>) => {
      if (reducedMotionRef.current || e.pointerType !== 'mouse') return;
      const state = getInteraction(productId);
      state.pressed = true;
      applyCardTransform(productId);
    },
    [applyCardTransform, getInteraction],
  );

  const handleCardPointerUp = useCallback(
    (productId: string) => {
      const state = getInteraction(productId);
      if (state.pressed) {
        state.pressed = false;
        applyCardTransform(productId);
      }
    },
    [applyCardTransform, getInteraction],
  );

  const handleAddToCart = useCallback(
    (product: Product, e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();

      // Commit to cart immediately (never wait for fly-to-cart completion)
      addProduct(product.id, 1);

      const slotEl = slotRefs.current[product.id];
      const imgEl = imgRefs.current[product.id];
      const targetRect = getCartTargetRect();

      if (slotEl && targetRect && !reducedMotionRef.current) {
        const liveRect = slotEl.getBoundingClientRect();
        const naturalRatio =
          imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0
            ? imgEl.naturalHeight / imgEl.naturalWidth
            : 1.35;
        const sourceRect = computeContainedPackagingRect(
          {
            left: liveRect.left,
            top: liveRect.top,
            width: liveRect.width,
            height: liveRect.height,
          },
          naturalRatio,
        );

        launchFlyToCartAnimation({
          imageSrc: product.frontImage,
          fallbackSrc: product.localFrontImage,
          sourceRect,
          targetRect,
          reducedMotion: reducedMotionRef.current,
        });
      }
    },
    [addProduct, getCartTargetRect],
  );

  const activeProducts = getActiveProducts(PRODUCTS);
  const desktopColumns = computeShopDesktopColumns(activeProducts.length);
  const shopCaption =
    activeProducts.length === 5
      ? 'Five Isabel favorites. Choose your next meal or try them all.'
      : activeProducts.length === 1
        ? 'One Isabel favorite. Ready to heat, serve, and enjoy.'
        : `${activeProducts.length} Isabel favorites. Choose your next meal or try them all.`;

  // Desktop scale factor w = vw / 1440
  const wUnit = Math.max(0.68, Math.min(1.18, vw / 1440));
  const desktopCardHeight = Math.round(390 * wUnit);
  const desktopCardRadius = Math.round(22 * wUnit);
  const desktopGridGap = Math.round(18 * wUnit);

  return (
    <section
      id="shop"
      ref={sectionRef}
      data-testid="shop-section"
      aria-labelledby="shop-heading"
      className="relative z-[1] bg-[#F8F2EA] text-[#1D1A22] pt-24 sm:pt-28 pb-28 sm:pb-28 overflow-x-clip"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Editorial Heading & Caption */}
        <header className="mb-10 sm:mb-14 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <h2
            id="shop-heading"
            data-testid="shop-heading"
            className="font-display uppercase tracking-[-0.04em] leading-[0.9] text-[#1D1A22] m-0"
            style={{
              fontSize: isMobile
                ? 'clamp(42px, 14vw, 62px)'
                : `clamp(54px, ${(94 * wUnit).toFixed(1)}px, 108px)`,
            }}
          >
            <span className="block overflow-hidden pb-[0.04em]">
              <span
                className="block will-change-transform"
                style={{
                  transform: headingRevealed
                    ? 'translate3d(0, 0%, 0)'
                    : 'translate3d(0, 105%, 0)',
                  transition: reducedMotion
                    ? 'none'
                    : 'transform 1000ms cubic-bezier(.16, 1, .3, 1) 0ms',
                }}
              >
                SHOP YOUR
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.04em]">
              <span
                className="block will-change-transform"
                style={{
                  transform: headingRevealed
                    ? 'translate3d(0, 0%, 0)'
                    : 'translate3d(0, 105%, 0)',
                  transition: reducedMotion
                    ? 'none'
                    : 'transform 1000ms cubic-bezier(.16, 1, .3, 1) 80ms',
                }}
              >
                FAVORITES
              </span>
            </span>
          </h2>

          <p
            data-testid="shop-caption"
            className="max-w-[34ch] text-sm sm:text-base text-[#1D1A22]/72 leading-relaxed lg:pb-2"
            style={{
              opacity: headingRevealed ? 1 : 0,
              transform: headingRevealed
                ? 'translate3d(0, 0, 0)'
                : 'translate3d(0, 14px, 0)',
              transition: reducedMotion
                ? 'none'
                : 'opacity 700ms ease 180ms, transform 800ms cubic-bezier(.16, 1, .3, 1) 180ms',
            }}
          >
            {shopCaption}
          </p>
        </header>

        {/* Desktop Dynamic Grid / Mobile Horizontal Scroll-Snap Strip */}
        <div
          ref={stripRef}
          data-testid="shop-product-grid"
          data-native-scroll={isMobile ? 'true' : undefined}
          onTouchStart={() => {
            userTouchedStripRef.current = true;
          }}
          onPointerDown={(e) => {
            if (isMobile && e.pointerType !== 'mouse') {
              userTouchedStripRef.current = true;
            }
          }}
          className={
            isMobile
              ? 'no-scrollbar -mx-5 px-5 pb-4 flex flex-nowrap gap-4 overflow-x-auto snap-x snap-mandatory'
              : 'grid items-stretch'
          }
          style={
            isMobile
              ? undefined
              : {
                  gridTemplateColumns: `repeat(${desktopColumns}, minmax(0, 1fr))`,
                  gap: `${desktopGridGap}px`,
                }
          }
        >
          {activeProducts.map((product) => {
            const theme =
              themes[product.id] ?? productColorRegistry.getTheme(product.id);
            const isDarkInk = theme.foregroundHex.toUpperCase() === '#1D1A22';
            const isActiveTravellerTarget = product.id === activeProductId;

            return (
              <div
                key={product.id}
                className={
                  isMobile
                    ? 'w-[min(68vw,300px)] shrink-0 snap-center'
                    : 'min-w-0'
                }
                style={{ perspective: '1200px' }}
              >
                <article
                  ref={(el) => {
                    cardRefs.current[product.id] = el;
                  }}
                  data-testid={`shop-card-${product.id}`}
                  data-product-id={product.id}
                  data-active-traveller={
                    isActiveTravellerTarget ? 'true' : 'false'
                  }
                  data-traveller-owned="false"
                  onPointerMove={(e) => handleCardPointerMove(product.id, e)}
                  onPointerLeave={() => handleCardPointerLeave(product.id)}
                  onPointerDown={(e) => handleCardPointerDown(product.id, e)}
                  onPointerUp={() => handleCardPointerUp(product.id)}
                  onPointerCancel={() => handleCardPointerLeave(product.id)}
                  className="relative flex flex-col justify-between overflow-hidden select-none"
                  style={{
                    height: isMobile ? '386px' : `${desktopCardHeight}px`,
                    borderRadius: isMobile ? '18px' : `${desktopCardRadius}px`,
                    backgroundColor: theme.primaryHex,
                    backgroundImage: `radial-gradient(circle at 50% 42%, ${theme.lightHex}33 0%, transparent 66%)`,
                    color: theme.foregroundHex,
                    border: isDarkInk
                      ? '1px solid rgba(29, 26, 34, 0.10)'
                      : '1px solid rgba(248, 242, 234, 0.16)',
                    boxShadow: '0 12px 26px -18px rgba(40, 30, 20, 0.22)',
                    transformStyle: 'preserve-3d',
                    willChange: 'transform',
                    transition: reducedMotion
                      ? 'none'
                      : 'transform 150ms cubic-bezier(.22, .8, .24, 1), box-shadow 180ms ease',
                  }}
                >
                  {/* Top Product Title */}
                  <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-1 flex items-start justify-between gap-2">
                    <h3
                      className="font-display uppercase tracking-[-0.03em] leading-[1.02] m-0"
                      style={{
                        fontSize: isMobile
                          ? '19px'
                          : 'clamp(14px, 1.28vw, 19px)',
                        color: theme.foregroundHex,
                      }}
                    >
                      {product.name}
                    </h3>
                  </div>

                  {/* Center Packaging Slot (Anchor C Landing Target & Click-to-Poke) */}
                  <div className="flex-1 min-h-0 px-4 sm:px-5 py-2 flex items-center justify-center">
                    <div
                      ref={(el) => {
                        slotRefs.current[product.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      data-testid={`shop-pack-slot-${product.id}`}
                      aria-label={`Interact with ${product.name} packaging`}
                      onClick={() => triggerPoke(product.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerPoke(product.id);
                        }
                      }}
                      className="w-full h-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded-xl"
                      style={{
                        outlineColor: theme.foregroundHex,
                      }}
                    >
                      <ShopProductImage
                        product={product}
                        imgRef={(el) => {
                          imgRefs.current[product.id] = el;
                        }}
                      />
                    </div>
                  </div>

                  {/* Bottom Meta Row: Weight, Exact PHP Price & 44px Circular '+' Button */}
                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className="font-mono-label text-[11px] uppercase tracking-[0.12em] leading-none opacity-75 m-0"
                        style={{ color: theme.foregroundHex }}
                      >
                        {product.weight}
                      </p>
                      <p
                        data-testid={`shop-price-${product.id}`}
                        className="font-mono-label text-base sm:text-lg font-medium leading-tight mt-1 m-0"
                        style={{ color: theme.foregroundHex }}
                      >
                        {formatPHP(product.price)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleAddToCart(product, e)}
                      data-testid={`add-to-cart-${product.id}`}
                      aria-label={`Add ${product.name} to cart`}
                      className="h-11 w-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        backgroundColor: isDarkInk ? '#1D1A22' : '#F8F2EA',
                        color: isDarkInk ? '#F8F2EA' : '#1D1A22',
                        outlineColor: theme.foregroundHex,
                        boxShadow: '0 8px 18px rgba(25, 26, 30, 0.22)',
                      }}
                    >
                      <Plus className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
