import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import {
  PRODUCTS,
  formatPHP,
  formatWeightGrams,
  getBundleEligibleProducts,
  type Product,
} from '../data/products';
import { productColorRegistry } from '../data/product-colors';
import type { ProductTheme } from '../lib/color-extraction';
import {
  BUNDLE_ADDED_FEEDBACK_MS,
  BUNDLE_AUTOFILL_DELAYS_MS,
  BUNDLE_FLIGHT_STAGGER_MS,
  BUNDLE_GLOW_DURATION_MS,
  BUNDLE_PACK_SIZE,
  BUNDLE_SLOT_ANIM_DURATION_MS,
  BUNDLE_SLOT_POSITIONS,
  addProductToBundleSlots,
  computeAutofillProductIds,
  computeBundleGlowDiameterPx,
  computeBundleSubtotalCentavos,
  computeBundleWeightGrams,
  countSelectedForProduct,
  createEmptyBundleSlots,
  getFilledBundleProductIds,
  getRemainingSlotCount,
  isBundleComplete,
  removeProductFromBundleSlot,
  type BundleSlots,
} from '../lib/bundle-math';
import { formatCentavosPHP, getRegistryProductById } from '../lib/cart-store';
import { computeContainedPackagingRect } from '../lib/shop-math';
import { launchFlyToCartAnimation } from '../lib/fly-to-cart';
import { useCart } from '../context/CartContext';

interface BundleBuilderSectionProps {
  activeProductId: string;
  themes: Record<string, ProductTheme>;
  vw: number;
  isMobile: boolean;
  reducedMotion: boolean;
}

function PackagingImg({
  product,
  alt,
  className,
  imgRef,
}: {
  product: Product;
  alt: string;
  className: string;
  imgRef?: (el: HTMLImageElement | null) => void;
}) {
  const [src, setSrc] = useState(product.frontImage);

  useEffect(() => {
    setSrc(product.frontImage);
  }, [product.id, product.frontImage]);

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (src !== product.localFrontImage) {
          setSrc(product.localFrontImage);
        }
      }}
      className={className}
    />
  );
}

/**
 * Section 04 — Build Your Own 3-Pack (#range).
 * Dark editorial contrast (#191A1E / #F8F2EA), dynamic radial glow synced to the
 * last selected product's measured HEX, 3 interactive floating slots using authentic
 * front WebP packaging (no extra WebGL renderer), one-shot 30%-visibility autofill,
 * exact integer-centavo pricing & dynamic weight, and staggered 3-pack fly-to-cart.
 */
export function BundleBuilderSection({
  activeProductId,
  themes,
  vw,
  isMobile,
  reducedMotion,
}: BundleBuilderSectionProps) {
  const { addBundle, getCartTargetRect } = useCart();

  const eligibleProducts = useMemo(() => getBundleEligibleProducts(PRODUCTS), []);
  const hasEligibleProducts = eligibleProducts.length > 0;

  const [slots, setSlots] = useState<BundleSlots>(() => createEmptyBundleSlots());
  const [lastSelectedProductId, setLastSelectedProductId] = useState<string | null>(
    null,
  );
  const [addedFeedback, setAddedFeedback] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const slotContainerRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);
  const slotImgRefs = useRef<(HTMLImageElement | null)[]>([null, null, null]);

  // Autofill & submission guards
  const hasInteractedRef = useRef(false);
  const hasAutofilledRef = useRef(false);
  const autofillTimersRef = useRef<number[]>([]);
  const flightTimersRef = useRef<number[]>([]);
  const feedbackTimerRef = useRef<number | null>(null);
  const submittingRef = useRef(false);

  const activeProductIdRef = useRef(activeProductId);
  activeProductIdRef.current = activeProductId;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const wUnit = Math.max(0.68, Math.min(1.18, vw / 1440));
  const wUnitRef = useRef(wUnit);
  wUnitRef.current = wUnit;

  const cancelPendingAutofill = useCallback(() => {
    for (const timer of autofillTimersRef.current) {
      window.clearTimeout(timer);
    }
    autofillTimersRef.current = [];
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      cancelPendingAutofill();
      for (const timer of flightTimersRef.current) {
        window.clearTimeout(timer);
      }
      flightTimersRef.current = [];
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, [cancelPendingAutofill]);

  // Animate radial glow pulse (0.55 -> 1 over 600ms) on product selection
  const pulseGlow = useCallback(() => {
    if (reducedMotionRef.current) return;
    const el = glowRef.current;
    if (!el || typeof el.animate !== 'function') return;
    el.animate(
      [
        { opacity: 0.55, transform: 'translate(-50%, -50%) scale(0.92)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
      ],
      {
        duration: BUNDLE_GLOW_DURATION_MS,
        easing: 'cubic-bezier(.22, .8, .24, 1)',
      },
    );
  }, []);

  // Animate filled slot drop-in (~40w above, scale 0.8 -> 1 over 550ms)
  const animateSlotEntry = useCallback((slotIndex: number) => {
    if (reducedMotionRef.current) return;
    window.requestAnimationFrame(() => {
      const el = slotContainerRefs.current[slotIndex];
      if (!el || typeof el.animate !== 'function') return;
      const dropPx = Math.round(40 * wUnitRef.current);
      el.animate(
        [
          {
            opacity: 0,
            transform: `translate3d(0px, -${dropPx}px, 0px) scale(0.8)`,
          },
          {
            opacity: 1,
            transform: 'translate3d(0px, 0px, 0px) scale(1)',
          },
        ],
        {
          duration: BUNDLE_SLOT_ANIM_DURATION_MS,
          easing: 'cubic-bezier(.22, .8, .24, 1)',
        },
      );
    });
  }, []);

  // One-shot initial bundle autofill when #range first reaches >= 30% visibility
  useEffect(() => {
    if (!hasEligibleProducts) return;
    const sectionEl = sectionRef.current;
    if (!sectionEl || typeof IntersectionObserver === 'undefined') return;

    const triggerAutofill = () => {
      if (hasInteractedRef.current || hasAutofilledRef.current) return;
      hasAutofilledRef.current = true;

      const autofillIds = computeAutofillProductIds(
        activeProductIdRef.current,
        eligibleProducts,
      );
      if (autofillIds.length === 0) return;

      if (reducedMotionRef.current) {
        setSlots([
          autofillIds[0] ?? null,
          autofillIds[1] ?? null,
          autofillIds[2] ?? null,
        ]);
        setLastSelectedProductId(autofillIds[autofillIds.length - 1] ?? null);
        return;
      }

      autofillIds.forEach((productId, idx) => {
        const delay = BUNDLE_AUTOFILL_DELAYS_MS[idx] ?? 250 + idx * 160;
        const timer = window.setTimeout(() => {
          if (hasInteractedRef.current) return;
          setSlots((prev) => {
            if (prev[idx] !== null) return prev;
            const next: BundleSlots = [...prev] as BundleSlots;
            next[idx] = productId;
            return next;
          });
          setLastSelectedProductId(productId);
          pulseGlow();
          animateSlotEntry(idx);
        }, delay);
        autofillTimersRef.current.push(timer);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
            triggerAutofill();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: [0, 0.3, 0.45] },
    );

    observer.observe(sectionEl);
    return () => observer.disconnect();
  }, [animateSlotEntry, eligibleProducts, hasEligibleProducts, pulseGlow]);

  const handleSelectProduct = useCallback(
    (product: Product) => {
      hasInteractedRef.current = true;
      cancelPendingAutofill();

      setSlots((prev) => {
        const res = addProductToBundleSlots(prev, product.id, eligibleProducts);
        if (!res.added || res.placedSlotIndex === null) {
          return prev;
        }
        setLastSelectedProductId(product.id);
        pulseGlow();
        animateSlotEntry(res.placedSlotIndex);
        return res.slots;
      });
    },
    [animateSlotEntry, cancelPendingAutofill, eligibleProducts, pulseGlow],
  );

  const handleRemoveSlot = useCallback(
    (slotIndex: number) => {
      hasInteractedRef.current = true;
      cancelPendingAutofill();

      setSlots((prev) => {
        if (prev[slotIndex] === null) return prev;
        const next = removeProductFromBundleSlot(prev, slotIndex);
        const remaining = getFilledBundleProductIds(next);
        if (remaining.length === 0) {
          setLastSelectedProductId(null);
        } else {
          setLastSelectedProductId(remaining[remaining.length - 1]);
        }
        return next;
      });
    },
    [cancelPendingAutofill],
  );

  const handleClearSlots = useCallback(() => {
    hasInteractedRef.current = true;
    cancelPendingAutofill();
    setSlots(createEmptyBundleSlots());
    setLastSelectedProductId(null);
  }, [cancelPendingAutofill]);

  const filledIds = useMemo(() => getFilledBundleProductIds(slots), [slots]);
  const filledCount = filledIds.length;
  const remainingCount = getRemainingSlotCount(slots);
  const complete = isBundleComplete(slots);

  const subtotalCentavos = useMemo(
    () => computeBundleSubtotalCentavos(slots, PRODUCTS),
    [slots],
  );
  const formattedSubtotal = formatCentavosPHP(subtotalCentavos);
  const totalWeightGrams = useMemo(
    () => computeBundleWeightGrams(slots, PRODUCTS),
    [slots],
  );

  // Resolve radial glow color: last selected product's primary HEX, or subtle active hero fallback when empty
  const glowColorHex = useMemo(() => {
    const refId = lastSelectedProductId ?? activeProductId;
    const theme = themes[refId] ?? productColorRegistry.getTheme(refId);
    return theme?.primaryHex ?? '#F8F2EA';
  }, [activeProductId, lastSelectedProductId, themes]);

  const glowDiameterPx = computeBundleGlowDiameterPx(vw, isMobile);
  const hasSelection = filledCount > 0;

  const handleAddBundleToCart = useCallback(() => {
    if (!complete || submittingRef.current || addedFeedback) return;
    submittingRef.current = true;
    hasInteractedRef.current = true;
    cancelPendingAutofill();

    // 1. Snapshot selected 3 product IDs & visual slot rects before clearing
    const snapshotIds = getFilledBundleProductIds(slots);
    const targetRect = getCartTargetRect();
    const flightPayloads = snapshotIds.map((pid, idx) => {
      const product = getRegistryProductById(pid);
      const slotEl = slotContainerRefs.current[idx];
      const imgEl = slotImgRefs.current[idx];
      let sourceRect = null;
      if (slotEl) {
        const rect = slotEl.getBoundingClientRect();
        const ratio =
          imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0
            ? imgEl.naturalHeight / imgEl.naturalWidth
            : 1.3;
        sourceRect = computeContainedPackagingRect(
          {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          },
          ratio,
        );
      }
      return { product, sourceRect };
    });

    // 2. Commit valid bundle entry to CartContext immediately
    const committed = addBundle(snapshotIds);
    if (!committed) {
      submittingRef.current = false;
      return;
    }

    // 3. Fly all 3 packaging images staggered by 120ms (skipped under reduced motion)
    if (!reducedMotionRef.current && targetRect) {
      flightPayloads.forEach(({ product, sourceRect }, idx) => {
        if (!product || !sourceRect) return;
        const timer = window.setTimeout(() => {
          launchFlyToCartAnimation({
            imageSrc: product.frontImage,
            fallbackSrc: product.localFrontImage,
            sourceRect,
            targetRect,
            reducedMotion: reducedMotionRef.current,
          });
        }, idx * BUNDLE_FLIGHT_STAGGER_MS);
        flightTimersRef.current.push(timer);
      });
    }

    // 4. Clear builder immediately and show "Added to cart" confirmation for 1600ms
    setSlots(createEmptyBundleSlots());
    setLastSelectedProductId(null);
    setAddedFeedback(true);

    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setAddedFeedback(false);
      submittingRef.current = false;
    }, BUNDLE_ADDED_FEEDBACK_MS);
  }, [
    addBundle,
    addedFeedback,
    cancelPendingAutofill,
    complete,
    getCartTargetRect,
    slots,
  ]);

  const ctaLabel = addedFeedback
    ? 'Added to cart'
    : complete
      ? `Add 3-Pack to Cart · ${formattedSubtotal}`
      : `Pick ${remainingCount} more · ${formattedSubtotal}`;

  return (
    <section
      id="range"
      ref={sectionRef}
      data-testid="bundle-builder-section"
      data-bundle-count={filledCount}
      data-bundle-complete={complete ? 'true' : 'false'}
      data-glow-hex={glowColorHex}
      aria-labelledby="bundle-heading"
      className="relative z-[3] min-h-[100svh] bg-[#191A1E] text-[#F8F2EA] flex flex-col justify-between overflow-x-clip pt-20 sm:pt-28 pb-24 sm:pb-12"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] gap-8 lg:gap-12 items-center">
          {/* LEFT COLUMN (Desktop) / TOP + BOTTOM FLOW (Mobile): Headline, Controls, Thumbnails, CTA */}
          <div className="order-1 flex flex-col">
            <header>
              <h2
                id="bundle-heading"
                data-testid="bundle-heading"
                className="font-display uppercase tracking-[-0.04em] leading-[0.92] text-[#F8F2EA] m-0"
                style={{
                  fontSize: isMobile
                    ? 'clamp(36px, 11.4vw, 48px)'
                    : `clamp(52px, ${(86 * wUnit).toFixed(1)}px, 98px)`,
                }}
              >
                <span className="block">BUILD YOUR</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 sm:gap-x-3.5 gap-y-1">
                  <span>OWN</span>
                  <span
                    aria-label="3"
                    className="inline-flex items-center justify-center rounded-[0.18em] bg-[#F8F2EA] text-[#191A1E] px-[0.26em] py-[0.06em] leading-[0.92] shadow-[0_10px_28px_rgba(0,0,0,0.32)]"
                  >
                    {BUNDLE_PACK_SIZE}
                  </span>
                  <span>PACK</span>
                </span>
              </h2>

              <p
                data-testid="bundle-caption"
                className="mt-4 max-w-[38ch] text-sm sm:text-base text-[#F8F2EA]/72 leading-relaxed"
              >
                Mix and match three Isabel favorites.
              </p>
            </header>

            {/* Mobile-only interactive stage sits right below header for thumb-friendly composition */}
            {isMobile && (
              <div className="mt-5 mb-6">
                <BundleSlotsStage
                  slots={slots}
                  themes={themes}
                  glowRef={glowRef}
                  glowColorHex={glowColorHex}
                  glowDiameterPx={glowDiameterPx}
                  hasSelection={hasSelection}
                  isMobile={true}
                  reducedMotion={reducedMotion}
                  slotContainerRefs={slotContainerRefs}
                  slotImgRefs={slotImgRefs}
                  onRemoveSlot={handleRemoveSlot}
                />
              </div>
            )}

            {/* Dynamic Registry-Driven Product Thumbnails */}
            <div className="mt-2 lg:mt-8">
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#F8F2EA]/60">
                  Choose {BUNDLE_PACK_SIZE} Varieties ({filledCount}/{BUNDLE_PACK_SIZE})
                </span>
                {hasSelection && !addedFeedback && (
                  <button
                    type="button"
                    onClick={handleClearSlots}
                    data-testid="bundle-clear-button"
                    className="inline-flex items-center gap-1.5 font-mono-label text-[11px] uppercase tracking-[0.1em] text-[#F8F2EA]/65 hover:text-[#F8F2EA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F2EA] rounded-full px-2 py-1"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {!hasEligibleProducts ? (
                <div
                  data-testid="bundle-empty-catalog"
                  className="rounded-2xl border border-[#F8F2EA]/14 bg-[#F8F2EA]/[0.04] px-5 py-6 text-sm text-[#F8F2EA]/70"
                >
                  No bundle-eligible varieties are currently available.
                </div>
              ) : (
                <div
                  data-testid="bundle-thumbnails"
                  role="group"
                  aria-label="Select Isabel products for your 3-pack"
                  className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3 ${
                    eligibleProducts.length > 5
                      ? 'max-h-[360px] overflow-y-auto pr-0.5'
                      : ''
                  }`}
                >
                  {eligibleProducts.map((product) => {
                    const theme =
                      themes[product.id] ?? productColorRegistry.getTheme(product.id);
                    const isDarkInk =
                      theme.foregroundHex.toUpperCase() === '#1D1A22';
                    const selectedQty = countSelectedForProduct(slots, product.id);
                    const isDisabled = complete || addedFeedback;

                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleSelectProduct(product)}
                        data-testid={`bundle-thumb-${product.id}`}
                        data-selected-qty={selectedQty}
                        aria-label={`Add ${product.name}, ${formatPHP(product.price)}, currently ${selectedQty} selected`}
                        className={`group relative flex flex-col justify-between rounded-2xl p-2.5 sm:p-3 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F2EA] ${
                          isDisabled
                            ? 'opacity-55 cursor-not-allowed'
                            : 'cursor-pointer hover:-translate-y-1 active:scale-[0.98]'
                        }`}
                        style={{
                          backgroundColor: theme.primaryHex,
                          backgroundImage: `radial-gradient(circle at 50% 35%, ${theme.lightHex}36 0%, transparent 70%)`,
                          color: theme.foregroundHex,
                          border:
                            selectedQty > 0
                              ? '2px solid #F8F2EA'
                              : isDarkInk
                                ? '1px solid rgba(29, 26, 34, 0.14)'
                                : '1px solid rgba(248, 242, 234, 0.18)',
                          boxShadow:
                            selectedQty > 0
                              ? '0 12px 26px rgba(0, 0, 0, 0.36)'
                              : '0 8px 18px rgba(0, 0, 0, 0.22)',
                        }}
                      >
                        {/* Quantity indicator badge when product is selected in >= 1 slot */}
                        <div className="flex items-center justify-between gap-1 min-h-[20px]">
                          <span
                            className="font-mono-label text-[10px] uppercase tracking-[0.1em] opacity-75"
                            style={{ color: theme.foregroundHex }}
                          >
                            {product.weight}
                          </span>
                          {selectedQty > 0 ? (
                            <span
                              data-testid={`bundle-thumb-qty-${product.id}`}
                              className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-[#191A1E] text-[#F8F2EA] font-mono-label text-[10px] font-medium"
                            >
                              ×{selectedQty}
                            </span>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="inline-flex items-center justify-center h-5 w-5 rounded-full opacity-70 group-hover:opacity-100 transition-opacity"
                              style={{
                                backgroundColor: isDarkInk
                                  ? 'rgba(29, 26, 34, 0.14)'
                                  : 'rgba(248, 242, 234, 0.18)',
                              }}
                            >
                              <Plus className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        {/* Authentic Front Packaging Thumbnail */}
                        <div className="my-2 h-[68px] sm:h-[78px] w-full flex items-center justify-center">
                          <PackagingImg
                            product={product}
                            alt=""
                            className="max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_8px_14px_rgba(25,26,30,0.28)]"
                          />
                        </div>

                        {/* Name & Exact PHP Retail Price */}
                        <div className="min-w-0">
                          <p
                            className="font-display text-[11px] sm:text-xs uppercase tracking-[-0.02em] leading-[1.08] m-0 line-clamp-2"
                            style={{ color: theme.foregroundHex }}
                          >
                            {product.name}
                          </p>
                          <p
                            data-testid={`bundle-thumb-price-${product.id}`}
                            className="font-mono-label text-[11px] sm:text-xs font-medium mt-1 m-0 opacity-90"
                            style={{ color: theme.foregroundHex }}
                          >
                            {formatPHP(product.price)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Full-capacity guidance note */}
              <div
                aria-live="polite"
                className="mt-3 min-h-[20px] font-mono-label text-[11px] tracking-[0.04em] text-[#F8F2EA]/68"
              >
                {complete && !addedFeedback ? (
                  <span data-testid="bundle-capacity-notice">
                    3-pack full — remove a pack{' '}
                    {isMobile ? 'above' : 'on the right'} to swap.
                  </span>
                ) : addedFeedback ? (
                  <span data-testid="bundle-added-notice" className="text-[#F8F2EA]">
                    Custom 3-pack added to your cart.
                  </span>
                ) : (
                  <span>
                    Duplicates allowed · Select any {BUNDLE_PACK_SIZE} packs.
                  </span>
                )}
              </div>
            </div>

            {/* Live Pricing, Weight & Primary Action */}
            <div className="mt-5 pt-5 border-t border-[#F8F2EA]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-baseline gap-5 sm:gap-7">
                <div>
                  <span className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#F8F2EA]/55">
                    3-Pack Total
                  </span>
                  <span
                    data-testid="bundle-subtotal"
                    className="font-mono-label text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#F8F2EA]"
                  >
                    {formattedSubtotal}
                  </span>
                </div>
                <div>
                  <span className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#F8F2EA]/55">
                    Net Weight
                  </span>
                  <span
                    data-testid="bundle-weight"
                    className="font-mono-label text-sm sm:text-base font-medium text-[#F8F2EA]/85"
                  >
                    {formatWeightGrams(totalWeightGrams)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={!complete || addedFeedback || !hasEligibleProducts}
                onClick={handleAddBundleToCart}
                data-testid="bundle-add-to-cart"
                aria-label={ctaLabel}
                className={`h-12 sm:h-13 px-6 sm:px-7 rounded-full font-ui text-xs sm:text-sm font-semibold tracking-[-0.01em] inline-flex items-center justify-center gap-2 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F2EA] w-full sm:w-auto shrink-0 ${
                  addedFeedback
                    ? 'cursor-default'
                    : complete
                      ? 'shadow-[0_12px_28px_rgba(0,0,0,0.34)] active:scale-[0.98] hover:brightness-105 cursor-pointer'
                      : 'border border-[#F8F2EA]/18 cursor-not-allowed'
                }`}
                style={{
                  backgroundColor: addedFeedback
                    ? '#3E7D0A'
                    : complete
                      ? '#F8F2EA'
                      : 'rgba(248, 242, 234, 0.12)',
                  color: addedFeedback
                    ? '#F8F2EA'
                    : complete
                      ? '#191A1E'
                      : 'rgba(248, 242, 234, 0.58)',
                }}
              >
                {addedFeedback && (
                  <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                )}
                <span>{ctaLabel}</span>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop): Radial Glow + 3 Interactive Floating Bundle Slots */}
          {!isMobile && (
            <div className="order-2 flex items-center justify-center">
              <BundleSlotsStage
                slots={slots}
                themes={themes}
                glowRef={glowRef}
                glowColorHex={glowColorHex}
                glowDiameterPx={glowDiameterPx}
                hasSelection={hasSelection}
                isMobile={false}
                reducedMotion={reducedMotion}
                slotContainerRefs={slotContainerRefs}
                slotImgRefs={slotImgRefs}
                onRemoveSlot={handleRemoveSlot}
              />
            </div>
          )}
        </div>
      </div>

      {/* Centered Editorial Footer */}
      <footer className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-10 mt-10 sm:mt-14 pt-6 border-t border-[#F8F2EA]/12">
        <p
          data-testid="site-footer-credit"
          className="text-center font-mono-label text-[11px] sm:text-xs tracking-[0.08em] text-[#F8F2EA]/65 m-0"
        >
          Isabel Frozen Products by EMG Excelente Foods Inc | Developed by:
          ChrlzLabs | 2026
        </p>
      </footer>
    </section>
  );
}

interface BundleSlotsStageProps {
  slots: BundleSlots;
  themes: Record<string, ProductTheme>;
  glowRef: React.RefObject<HTMLDivElement | null>;
  glowColorHex: string;
  glowDiameterPx: number;
  hasSelection: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
  slotContainerRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  slotImgRefs: React.MutableRefObject<(HTMLImageElement | null)[]>;
  onRemoveSlot: (slotIndex: number) => void;
}

function BundleSlotsStage({
  slots,
  themes,
  glowRef,
  glowColorHex,
  glowDiameterPx,
  hasSelection,
  isMobile,
  reducedMotion,
  slotContainerRefs,
  slotImgRefs,
  onRemoveSlot,
}: BundleSlotsStageProps) {
  return (
    <div
      data-testid="bundle-stage"
      className="relative w-full mx-auto select-none"
      style={{
        maxWidth: isMobile ? '360px' : '640px',
        height: isMobile ? 'min(82vw, 330px)' : 'min(62vh, 560px)',
        minHeight: isMobile ? '250px' : '420px',
      }}
    >
      {/* Dynamic Radial Glow (strictly behind packaging slots, dead-centered without Tailwind translate conflict) */}
      <div
        ref={glowRef}
        data-testid="bundle-radial-glow"
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full z-0"
        style={{
          width: `${glowDiameterPx}px`,
          height: `${glowDiameterPx}px`,
          transform: 'translate(-50%, -50%)',
          background: `radial-gradient(circle at 50% 50%, ${glowColorHex} 0%, ${glowColorHex}66 36%, transparent 72%)`,
          opacity: hasSelection ? 0.92 : 0.26,
          filter: 'blur(26px)',
          transition: reducedMotion
            ? 'none'
            : 'background 520ms ease, opacity 520ms ease',
        }}
      />

      {/* Subtle architectural orbital ring behind slots */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F8F2EA]/[0.08] z-0"
        style={{
          width: isMobile ? '78%' : '76%',
          aspectRatio: '1 / 1',
        }}
      />

      {/* 3 Interactive Bundle Slots at exact Part 04 relative coordinates */}
      {BUNDLE_SLOT_POSITIONS.map((pos) => {
        const productId = slots[pos.slotIndex];
        const product = productId ? getRegistryProductById(productId) : undefined;
        const theme = product
          ? themes[product.id] ?? productColorRegistry.getTheme(product.id)
          : null;

        const zLayer = pos.slotIndex === 0 ? 'z-[2]' : 'z-[3]';
        const isLandscapePack =
          product?.packagingStyle === 'flexible-pillow' ||
          product?.packagingStyle === 'vacuum-flat';

        // Keep remove buttons on unobstructed outer corners: Slot 2 (bottom-left) -> top-left; Slots 1 & 3 -> top-right
        const removePosClass =
          pos.slotIndex === 1
            ? '-top-1.5 -left-1.5 sm:top-0 sm:left-0'
            : '-top-1.5 -right-1.5 sm:top-0 sm:right-0';

        // Keep all 3 product labels unobstructed: Slot 1 (top) -> above pack; Slots 2 & 3 -> below pack
        const labelPosClass =
          pos.slotIndex === 0 ? '-top-6' : '-bottom-4';

        return (
          <div
            key={pos.slotIndex}
            data-testid={`bundle-slot-${pos.slotIndex}`}
            data-slot-filled={product ? 'true' : 'false'}
            data-slot-product={product?.id ?? ''}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${zLayer}`}
            style={{
              left: `${pos.leftPct}%`,
              top: `${pos.topPct}%`,
              width: isMobile
                ? isLandscapePack
                  ? '36%'
                  : '31%'
                : isLandscapePack
                  ? '33%'
                  : '29%',
              height: isMobile ? '43%' : '43%',
            }}
          >
            {product ? (
              <div
                ref={(el) => {
                  slotContainerRefs.current[pos.slotIndex] = el;
                }}
                className="group relative w-full h-full flex items-center justify-center pointer-events-none"
              >
                <PackagingImg
                  product={product}
                  alt={`${product.name} in ${pos.label}`}
                  imgRef={(el) => {
                    slotImgRefs.current[pos.slotIndex] = el;
                  }}
                  className="pointer-events-none max-h-full max-w-full w-auto h-auto object-contain drop-shadow-[0_22px_34px_rgba(0,0,0,0.48)] transition-transform duration-200"
                />

                {/* Accessible remove button positioned cleanly on outer perimeter */}
                <button
                  type="button"
                  onClick={() => onRemoveSlot(pos.slotIndex)}
                  data-testid={`bundle-slot-remove-${pos.slotIndex}`}
                  aria-label={`Remove ${product.name} from ${pos.label}`}
                  title={`Remove ${product.name}`}
                  className={`pointer-events-auto absolute ${removePosClass} z-20 h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#191A1E]/95 text-[#F8F2EA] border border-[#F8F2EA]/40 hover:bg-[#F8F2EA] hover:text-[#191A1E] flex items-center justify-center shadow-[0_8px_18px_rgba(0,0,0,0.48)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F2EA]`}
                >
                  <X className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.25]" aria-hidden="true" />
                </button>

                {/* Crisp unobstructed product caption pill */}
                <span
                  className={`pointer-events-none absolute ${labelPosClass} left-1/2 -translate-x-1/2 max-w-[104%] sm:max-w-[132%] truncate rounded-full px-2 sm:px-2.5 py-0.5 font-mono-label text-[8.5px] sm:text-[10px] uppercase tracking-[0.04em] sm:tracking-[0.06em] shadow-[0_6px_16px_rgba(0,0,0,0.4)]`}
                  style={{
                    backgroundColor: '#191A1E',
                    color: '#F8F2EA',
                    border: `1px solid ${theme?.primaryHex ?? 'rgba(248,242,234,0.28)'}`,
                  }}
                >
                  {product.name}
                </span>
              </div>
            ) : (
              <div
                ref={(el) => {
                  slotContainerRefs.current[pos.slotIndex] = el;
                  slotImgRefs.current[pos.slotIndex] = null;
                }}
                aria-label={`Empty ${pos.label}`}
                className="w-full h-full rounded-2xl border border-dashed border-[#F8F2EA]/24 bg-[#F8F2EA]/[0.03] flex flex-col items-center justify-center gap-1.5 px-2 text-center"
              >
                <span className="font-mono-label text-xs sm:text-sm font-medium text-[#F8F2EA]/48">
                  0{pos.slotIndex + 1}
                </span>
                <span className="font-mono-label text-[9px] sm:text-[10px] uppercase tracking-[0.12em] text-[#F8F2EA]/38">
                  Empty Slot
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
