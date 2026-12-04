import {
  MOBILE_BREAKPOINT,
  clamp,
  computeHeroUnit,
  lerp,
} from '../lib/carousel-math';
import {
  DISCOVERY_Z_TILT_RAD,
  computeDiscoveryMetrics,
  computeOtherCarouselFade,
  computeRotationTweenDurationMs,
  getStepTargetRotationRad,
  sineEaseInOut,
  type DiscoveryScrollMetrics,
} from '../lib/discovery-math';
import {
  ANCHOR_C_DEPTH_Z,
  ANCHOR_C_SHADOW_FACTOR,
  computeNearestFullTurnRad,
  computePerspectiveCompensatedHeight,
} from '../lib/shop-math';

/**
 * Unified screen-space pose descriptor for the single persistent travelling 3D product.
 * Supports Anchors A (Hero), B (Discovery), and C (Shop Card in Part 03).
 */
export interface ProductTravellerPose {
  screenX: number;
  screenY: number;
  productHeight: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  depthZ: number;
  opacity: number;
  scaleX: number;
  scaleY: number;
  shadowIntensity: number;
  /** 0..1 blend weight for perspective XY compensation at non-zero depthZ */
  perspectiveXYBlend: number;
}

export interface AnchorCRect {
  left: number;
  top: number;
  width: number;
  height: number;
  progress: number; // p3 in [0, 1]
  rotXRad?: number;
  rotYRad?: number;
  pokeScaleX?: number;
  pokeScaleY?: number;
  pressScale?: number;
  visibilityOpacity?: number; // 0..1 clipping against shop/strip/viewport bounds
}

export type AnchorCProvider = (
  productId: string,
  nowMs: number,
  activeHeightRatio: number,
) => AnchorCRect | null;

export interface TravellerFrameResult {
  metrics: DiscoveryScrollMetrics;
  /** True when the traveller owns the selected center product pose (p1 > 0) */
  isTravelling: boolean;
  /** Fade factor for all non-selected hero carousel products */
  otherCarouselFade: number;
  /** Current scrollY for keeping non-selected hero packs anchored to #flavors */
  scrollY: number;
  /** Current Part 03 discovery-to-shop handoff progress p3 in [0, 1] */
  shopProgressP3: number;
  /**
   * True ONLY when the persistent 3D traveller is actively occupying the
   * matching product's Anchor C shop card slot so the flat <img> hides cleanly
   * without duplication. Always false when clipped, scrolled away, or WebGL unavailable.
   */
  travellerOwnsShopCard: boolean;
  /** Product ID currently owned in Anchor C, or null */
  ownedShopProductId: string | null;
  /** Resolved pose for the persistent selected product */
  pose: ProductTravellerPose;
}

/**
 * Convert CSS screen-space coordinates to Three.js world space using the global
 * PerspectiveCamera convention (at z = 0, 1 world unit === 1 CSS pixel).
 * When perspectiveXYBlend > 0 and depthZ !== 0, applies exact perspective
 * compensation so outer shop cards align 1:1 with their CSS card center.
 */
export function screenToWorldXY(
  screenX: number,
  screenY: number,
  vw: number,
  vh: number,
  depthZ = 0,
  cameraDistance = 1200,
  perspectiveXYBlend = 0,
): { worldX: number; worldY: number } {
  const safeCamZ = Math.max(100, cameraDistance);
  const compFactor =
    perspectiveXYBlend > 0
      ? lerp(1, clamp((safeCamZ - depthZ) / safeCamZ, 0.5, 1.5), perspectiveXYBlend)
      : 1;
  return {
    worldX: (screenX - vw / 2) * compFactor,
    worldY: (vh / 2 - screenY) * compFactor,
  };
}

/**
 * Persistent Travelling 3D Product Controller (ProductTraveller).
 * Drives the single active product mesh seamlessly across:
 *   - Anchor A: Hero Carousel Center (#flavors)
 *   - Anchor B: Pinned Product Discovery (#inside -> inBar)
 *   - Anchor C: Shop Card Landing (#shop, Part 03)
 */
export class ProductTraveller {
  private discoverySectionEl: HTMLElement | null = null;
  private discoveryAnchorEl: HTMLElement | null = null;
  private anchorCProvider: AnchorCProvider | null = null;

  // Time-based step Y rotation tween state
  private currentStep: 0 | 1 | 2 | 3 = 0;
  private currentRotY = 0;
  private tweenActive = false;
  private tweenStartMs = 0;
  private tweenDurationMs = 720;
  private tweenFromRad = 0;
  private tweenToRad = 0;

  private lastMetrics: DiscoveryScrollMetrics = {
    p: 0,
    step: 0,
    q: 0,
    p1: 0,
    isIntersecting: false,
    exitProgress: 0,
  };

  setDiscoveryElements(
    sectionEl: HTMLElement | null,
    anchorEl: HTMLElement | null,
  ): void {
    this.discoverySectionEl = sectionEl;
    this.discoveryAnchorEl = anchorEl;
  }

  /** Register Anchor C provider (Part 03 Shop cards) */
  setAnchorCProvider(provider: AnchorCProvider | null): void {
    this.anchorCProvider = provider;
  }

  getLatestMetrics(): DiscoveryScrollMetrics {
    return this.lastMetrics;
  }

  getCurrentStepRotationRad(): number {
    return this.currentRotY;
  }

  private advanceStepRotation(
    targetStep: 0 | 1 | 2 | 3,
    nowMs: number,
    reducedMotion: boolean,
  ): number {
    if (targetStep !== this.currentStep) {
      const targetRad = getStepTargetRotationRad(targetStep);
      this.currentStep = targetStep;

      if (reducedMotion) {
        this.tweenActive = false;
        this.currentRotY = targetRad;
      } else {
        this.tweenActive = true;
        this.tweenStartMs = nowMs;
        this.tweenFromRad = this.currentRotY;
        this.tweenToRad = targetRad;
        this.tweenDurationMs = computeRotationTweenDurationMs(
          this.tweenFromRad,
          this.tweenToRad,
        );
      }
    }

    if (this.tweenActive) {
      if (this.tweenDurationMs <= 0) {
        this.currentRotY = this.tweenToRad;
        this.tweenActive = false;
      } else {
        const rawT = clamp(
          (nowMs - this.tweenStartMs) / this.tweenDurationMs,
          0,
          1,
        );
        const eased = sineEaseInOut(rawT);
        this.currentRotY = lerp(this.tweenFromRad, this.tweenToRad, eased);
        if (rawT >= 1) {
          this.currentRotY = this.tweenToRad;
          this.tweenActive = false;
        }
      }
    }

    return this.currentRotY;
  }

  /**
   * Compute the aspect-safe rendered productHeight for Anchor B (inBar) so neither
   * portrait pouches nor wide landscape packs (Skinless Longganisa, Cheezy Ham)
   * ever stretch or overflow their anchor bounds.
   */
  private computeAspectSafeDiscoveryHeight(
    anchorRect: DOMRect,
    heightRatio: number,
    vw: number,
  ): number {
    const isMobile = vw <= MOBILE_BREAKPOINT;
    const safeRatio = Math.max(0.25, heightRatio);

    const maxW =
      safeRatio < 0.92
        ? Math.min(vw * (isMobile ? 0.78 : 0.36), Math.max(anchorRect.width * 1.24, 300))
        : anchorRect.width;
    const maxH = anchorRect.height;

    const fittedWidth = Math.min(maxW, maxH / safeRatio);
    return fittedWidth * safeRatio;
  }

  evaluate(
    nowMs: number,
    vw: number,
    vh: number,
    reducedMotion: boolean,
    heroAnchorPose: ProductTravellerPose,
    activeProductId: string,
    activeHeightRatio: number,
    cameraDistance = 1200,
  ): TravellerFrameResult {
    const scrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;

    if (!this.discoverySectionEl) {
      const idleMetrics: DiscoveryScrollMetrics = {
        p: 0,
        step: 0,
        q: 0,
        p1: 0,
        isIntersecting: false,
        exitProgress: 0,
      };
      this.lastMetrics = idleMetrics;
      return {
        metrics: idleMetrics,
        isTravelling: false,
        otherCarouselFade: 1,
        scrollY,
        shopProgressP3: 0,
        travellerOwnsShopCard: false,
        ownedShopProductId: null,
        pose: heroAnchorPose,
      };
    }

    const sectionRect = this.discoverySectionEl.getBoundingClientRect();
    const metrics = computeDiscoveryMetrics(
      sectionRect.top,
      sectionRect.height,
      vh,
    );
    this.lastMetrics = metrics;

    const otherCarouselFade = computeOtherCarouselFade(metrics.p1);

    // Advance step rotation tween only when inside or transitioning into discovery;
    // reset cleanly to Step 0 (0 deg) when fully back in the hero carousel
    const targetStep: 0 | 1 | 2 | 3 = metrics.p1 <= 0.01 ? 0 : metrics.step;
    const stepRotY = this.advanceStepRotation(targetStep, nowMs, reducedMotion);

    // If completely in Hero (p1 === 0), return Anchor A untouched
    if (metrics.p1 <= 0.001) {
      return {
        metrics,
        isTravelling: false,
        otherCarouselFade: 1,
        scrollY,
        shopProgressP3: 0,
        travellerOwnsShopCard: false,
        ownedShopProductId: null,
        pose: heroAnchorPose,
      };
    }

    // Build Anchor B pose from live inBar getBoundingClientRect()
    const u = computeHeroUnit(vw, vh);
    const anchorRect = this.discoveryAnchorEl?.getBoundingClientRect();
    const fallbackW = Math.min(vw * 0.72, 378 * u);
    const fallbackH = Math.min(vh * 0.62, 583 * u);
    const rect =
      anchorRect && anchorRect.width > 10 && anchorRect.height > 10
        ? anchorRect
        : ({
            left: (vw - fallbackW) / 2,
            top: (vh - fallbackH) / 2,
            width: fallbackW,
            height: fallbackH,
          } as DOMRect);

    const idleBobPx = reducedMotion
      ? 0
      : Math.sin((nowMs / 3400) * Math.PI * 2) * (7 * u);

    // During final 24% storm (q), rotate an additional 720 degrees (4π rad) unless reduced motion
    const stormExtraRotY = reducedMotion
      ? 0
      : sineEaseInOut(metrics.q) * Math.PI * 4;

    // Slight scale swell during storm climax
    const stormScaleBoost = reducedMotion
      ? 1
      : 1 + Math.sin(metrics.q * Math.PI) * 0.06;

    const anchorBHeight = this.computeAspectSafeDiscoveryHeight(
      rect,
      activeHeightRatio,
      vw,
    );

    const anchorB: ProductTravellerPose = {
      screenX: rect.left + rect.width / 2,
      screenY: rect.top + rect.height / 2 + idleBobPx,
      productHeight: anchorBHeight,
      rotX: 0,
      rotY: stepRotY + stormExtraRotY,
      rotZ: DISCOVERY_Z_TILT_RAD,
      depthZ: 40 * u,
      opacity: 1,
      scaleX: stormScaleBoost,
      scaleY: stormScaleBoost,
      shadowIntensity: 1 - metrics.q * 0.55,
      perspectiveXYBlend: 0,
    };

    // Ease-in-out interpolation between Anchor A (Hero) and Anchor B (Discovery)
    const travelT = sineEaseInOut(metrics.p1);
    const pose: ProductTravellerPose = {
      screenX: lerp(heroAnchorPose.screenX, anchorB.screenX, travelT),
      screenY: lerp(heroAnchorPose.screenY, anchorB.screenY, travelT),
      productHeight: lerp(heroAnchorPose.productHeight, anchorB.productHeight, travelT),
      rotX: lerp(heroAnchorPose.rotX, anchorB.rotX, travelT),
      rotY: lerp(heroAnchorPose.rotY, anchorB.rotY, travelT),
      rotZ: lerp(heroAnchorPose.rotZ, anchorB.rotZ, travelT),
      depthZ: lerp(heroAnchorPose.depthZ, anchorB.depthZ, travelT),
      opacity: lerp(heroAnchorPose.opacity, anchorB.opacity, travelT),
      scaleX: lerp(heroAnchorPose.scaleX, anchorB.scaleX, travelT),
      scaleY: lerp(heroAnchorPose.scaleY, anchorB.scaleY, travelT),
      shadowIntensity: lerp(heroAnchorPose.shadowIntensity, anchorB.shadowIntensity, travelT),
      perspectiveXYBlend: 0,
    };

    // Anchor C handoff (Part 03 Shop Card) replaces the Part 02 exit fade whenever valid
    const anchorC =
      this.anchorCProvider?.(activeProductId, nowMs, activeHeightRatio) ?? null;

    let shopProgressP3 = 0;
    let travellerOwnsShopCard = false;

    if (anchorC && anchorC.progress > 0) {
      shopProgressP3 = clamp(anchorC.progress, 0, 1);
      const ct = sineEaseInOut(shopProgressP3);

      const targetCenterX = anchorC.left + anchorC.width / 2;
      const targetCenterY = anchorC.top + anchorC.height / 2;
      const targetDepthZ = ANCHOR_C_DEPTH_Z;
      const targetCompensatedHeight = computePerspectiveCompensatedHeight(
        anchorC.height,
        targetDepthZ,
        cameraDistance,
      );

      const cardTiltX = anchorC.rotXRad ?? 0;
      const cardTiltY = anchorC.rotYRad ?? 0;
      const pressScale = anchorC.pressScale ?? 1;
      const pokeScaleX = (anchorC.pokeScaleX ?? 1) * pressScale;
      const pokeScaleY = (anchorC.pokeScaleY ?? 1) * pressScale;
      const visibilityOpacity = clamp(anchorC.visibilityOpacity ?? 1, 0, 1);

      const nearestFullTurn = computeNearestFullTurnRad(pose.rotY);

      pose.screenX = lerp(pose.screenX, targetCenterX, ct);
      pose.screenY = lerp(pose.screenY, targetCenterY, ct);
      pose.productHeight = lerp(pose.productHeight, targetCompensatedHeight, ct);
      pose.rotX = lerp(pose.rotX, cardTiltX, ct);
      pose.rotY = lerp(pose.rotY, nearestFullTurn + cardTiltY, ct);
      pose.rotZ = lerp(pose.rotZ, 0, ct);
      pose.depthZ = lerp(pose.depthZ, targetDepthZ, ct);
      pose.scaleX = lerp(pose.scaleX, pokeScaleX, ct);
      pose.scaleY = lerp(pose.scaleY, pokeScaleY, ct);
      pose.shadowIntensity = lerp(pose.shadowIntensity, ANCHOR_C_SHADOW_FACTOR, ct);
      pose.perspectiveXYBlend = ct;

      // Clip / fade traveller cleanly when scrolled past #shop into #range or outside mobile strip
      // Keep full visibility during the flight into #shop while p3 < 0.72 so incoming handoff is smooth
      const clipBlend = clamp((shopProgressP3 - 0.55) / 0.35, 0, 1);
      const effectiveVisibility = lerp(1, visibilityOpacity, clipBlend);
      pose.opacity *= effectiveVisibility;
      pose.shadowIntensity *= effectiveVisibility;

      // Own the matching shop card slot whenever the traveller is visibly flying into or landed on it
      travellerOwnsShopCard =
        shopProgressP3 >= 0.15 &&
        visibilityOpacity >= 0.6 &&
        pose.opacity > 0.1;
    } else if (metrics.exitProgress > 0) {
      // Fallback graceful exit hide only if no Anchor C target is registered
      const exitFade = 1 - sineEaseInOut(metrics.exitProgress);
      pose.opacity *= exitFade;
      pose.screenY -= metrics.exitProgress * 70 * u;
      pose.scaleX *= 1 - metrics.exitProgress * 0.14;
      pose.scaleY *= 1 - metrics.exitProgress * 0.14;
      pose.shadowIntensity *= exitFade;
    }

    return {
      metrics,
      isTravelling: true,
      otherCarouselFade,
      scrollY,
      shopProgressP3,
      travellerOwnsShopCard,
      ownedShopProductId: travellerOwnsShopCard ? activeProductId : null,
      pose,
    };
  }
}
