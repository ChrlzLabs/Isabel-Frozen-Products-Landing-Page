import * as THREE from 'three';
import { PRODUCTS, DEFAULT_PRODUCT_INDEX } from '../data/products';
import {
  CAROUSEL_SLIDE_DURATION_MS,
  ENTRANCE_PACKAGING_DURATION_MS,
  FLOAT_AMPLITUDE_U,
  FLOAT_PERIOD_MS,
  computeHeroUnit,
  easeCarouselSlide,
  easePackagingEntrance,
  evaluateCarouselSlot,
  wrapProductIndex,
} from '../lib/carousel-math';
import {
  createProductPackagingMesh,
  type ProductMeshInstance,
} from './product-geometry';
import type { ProductTextureBundle, TextureManager } from './texture-manager';
import {
  ProductTraveller,
  screenToWorldXY,
  type ProductTravellerPose,
  type TravellerFrameResult,
} from './travelling-controller';

const POOL_SLOTS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;

interface PoolEntry {
  slotOffset: number;
  productIndex: number;
  mesh: ProductMeshInstance | null;
}

export interface CarouselStateSnapshot {
  activeIndex: number;
  isAnimating: boolean;
  isDragging: boolean;
}

export interface ProductCarouselCallbacks {
  onActiveIndexChange?: (newIndex: number, direction: number, immediate: boolean) => void;
  onSlideStart?: (
    fromIndex: number,
    toIndex: number,
    direction: number,
    durationMs: number,
  ) => void;
}

/**
 * Infinite looping 3D product carousel using an 11-object mesh pool
 * mapped across the 5 official Isabel Frozen Products.
 * Shares the exact active center mesh (slotOffset === 0) with ProductTraveller
 * so one persistent Three.js object travels seamlessly from Hero -> Discovery.
 */
export class ProductCarousel {
  readonly root = new THREE.Group();
  private pool: PoolEntry[] = [];
  private textureManager: TextureManager;
  private callbacks: ProductCarouselCallbacks;

  private continuousIndex: number = DEFAULT_PRODUCT_INDEX;
  private activeWrappedIndex: number = DEFAULT_PRODUCT_INDEX;

  // Slide animation state
  private slideActive = false;
  private slideStartTime = 0;
  private slideDuration = CAROUSEL_SLIDE_DURATION_MS;
  private slideFrom = DEFAULT_PRODUCT_INDEX;
  private slideTo = DEFAULT_PRODUCT_INDEX;

  // Entrance sweep animation state (1700ms cubic-bezier(.16,1,.3,1))
  // Triggered explicitly ONCE when cinematic intro completes or is skipped
  private entranceTriggered = false;
  private entranceStartTime: number | null = null;
  private entranceDone = false;

  // Dragging state
  private isDragging = false;
  private dragStartContinuous = DEFAULT_PRODUCT_INDEX;
  private dragOffsetSlots = 0;

  // Raycasting reusable helpers (zero GC in loop)
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private clickableMeshes: THREE.Object3D[] = [];

  private vw = 1440;
  private vh = 900;
  private reducedMotion = false;

  constructor(
    textureManager: TextureManager,
    callbacks: ProductCarouselCallbacks = {},
  ) {
    this.textureManager = textureManager;
    this.callbacks = callbacks;
    this.root.name = 'isabel-hero-carousel';

    for (const slotOffset of POOL_SLOTS) {
      this.pool.push({
        slotOffset,
        productIndex: wrapProductIndex(DEFAULT_PRODUCT_INDEX + slotOffset, PRODUCTS.length),
        mesh: null,
      });
    }
  }

  setViewport(vw: number, vh: number): void {
    this.vw = vw;
    this.vh = vh;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.entranceTriggered = true;
      this.entranceDone = true;
    }
  }

  /** Trigger the 1700ms hero packaging entrance sweep exactly once */
  triggerEntrance(): void {
    if (this.entranceTriggered) return;
    this.entranceTriggered = true;
    if (this.reducedMotion) {
      this.entranceDone = true;
      return;
    }
    this.entranceStartTime = performance.now();
  }

  /** Called as each product's real front+back textures become ready */
  onProductBundleReady(bundle: ProductTextureBundle): void {
    const prodIdx = PRODUCTS.findIndex((p) => p.id === bundle.productId);
    if (prodIdx === -1) return;

    this.rebuildPoolMeshesForProduct(prodIdx, bundle);
  }

  private rebuildPoolMeshesForProduct(
    productIndex: number,
    bundle: ProductTextureBundle,
  ): void {
    const product = PRODUCTS[productIndex];
    if (!product) return;

    for (const entry of this.pool) {
      if (entry.productIndex === productIndex && !entry.mesh) {
        const instance = createProductPackagingMesh(product, bundle);
        instance.group.userData.poolSlotOffset = entry.slotOffset;
        instance.frontMesh.userData.poolSlotOffset = entry.slotOffset;
        instance.backMesh.userData.poolSlotOffset = entry.slotOffset;
        entry.mesh = instance;
        this.root.add(instance.group);
      }
    }
    this.rebuildClickables();
  }

  private syncPoolAssignments(): void {
    if (PRODUCTS.length === 0) return;
    const centerInt = Math.round(this.continuousIndex);
    let mutated = false;

    for (const entry of this.pool) {
      const targetProdIdx = wrapProductIndex(
        centerInt + entry.slotOffset,
        PRODUCTS.length,
      );

      if (entry.productIndex !== targetProdIdx) {
        entry.productIndex = targetProdIdx;
        if (entry.mesh) {
          this.root.remove(entry.mesh.group);
          entry.mesh.dispose();
          entry.mesh = null;
          mutated = true;
        }
      }

      if (!entry.mesh) {
        const product = PRODUCTS[targetProdIdx];
        if (!product) continue;
        const bundle = this.textureManager.getBundle(product.id);
        if (bundle) {
          const instance = createProductPackagingMesh(product, bundle);
          instance.group.userData.poolSlotOffset = entry.slotOffset;
          instance.frontMesh.userData.poolSlotOffset = entry.slotOffset;
          instance.backMesh.userData.poolSlotOffset = entry.slotOffset;
          entry.mesh = instance;
          this.root.add(instance.group);
          mutated = true;
        } else {
          // On-demand cached texture load for scalable larger catalogs (> preload window)
          void this.textureManager.loadProduct(product).then((loaded) => {
            if (loaded) this.onProductBundleReady(loaded);
          });
        }
      }
    }

    if (mutated) {
      this.rebuildClickables();
    }
  }

  private rebuildClickables(): void {
    const targets: THREE.Object3D[] = [];
    for (const entry of this.pool) {
      if (entry.mesh) {
        targets.push(entry.mesh.frontMesh, entry.mesh.backMesh);
      }
    }
    this.clickableMeshes = targets;
  }

  getActiveIndex(): number {
    return this.activeWrappedIndex;
  }

  getState(): CarouselStateSnapshot {
    return {
      activeIndex: this.activeWrappedIndex,
      isAnimating: this.slideActive,
      isDragging: this.isDragging,
    };
  }

  /** Advance carousel by relative integer delta (e.g. +1, -1, +2) */
  stepBy(deltaSlots: number, durationMs = CAROUSEL_SLIDE_DURATION_MS): void {
    if (deltaSlots === 0) return;
    const baseTarget = this.slideActive
      ? this.slideTo
      : Math.round(this.continuousIndex);
    const nextContinuous = baseTarget + deltaSlots;
    this.animateToContinuous(nextContinuous, deltaSlots > 0 ? 1 : -1, durationMs);
  }

  /** Jump to a specific wrapped product index along the shortest circular arc */
  goToProductIndex(targetWrapped: number): void {
    const n = PRODUCTS.length;
    if (n <= 1) return;
    const currentWrapped = wrapProductIndex(this.continuousIndex, n);
    let diff = ((targetWrapped - currentWrapped) % n + n) % n;
    if (diff > n / 2) diff -= n;
    if (diff === 0) return;
    this.stepBy(diff);
  }

  private animateToContinuous(
    targetContinuous: number,
    direction: number,
    durationMs: number,
  ): void {
    const prevWrapped = this.activeWrappedIndex;
    const nextWrapped = wrapProductIndex(targetContinuous, PRODUCTS.length);

    if (this.reducedMotion) {
      this.slideActive = false;
      this.continuousIndex = targetContinuous;
      this.activeWrappedIndex = nextWrapped;
      this.syncPoolAssignments();
      if (nextWrapped !== prevWrapped) {
        this.callbacks.onSlideStart?.(prevWrapped, nextWrapped, direction, 0);
        this.callbacks.onActiveIndexChange?.(nextWrapped, direction, true);
      }
      return;
    }

    this.slideActive = true;
    this.slideStartTime = performance.now();
    this.slideDuration = durationMs;
    this.slideFrom = this.continuousIndex;
    this.slideTo = targetContinuous;
    this.activeWrappedIndex = nextWrapped;

    if (nextWrapped !== prevWrapped) {
      this.callbacks.onSlideStart?.(prevWrapped, nextWrapped, direction, durationMs);
      this.callbacks.onActiveIndexChange?.(nextWrapped, direction, false);
    }
  }

  /** Pointer drag lifecycle */
  beginDrag(): void {
    this.isDragging = true;
    this.slideActive = false;
    this.dragStartContinuous = this.continuousIndex;
    this.dragOffsetSlots = 0;
  }

  updateDrag(deltaXPx: number): void {
    if (!this.isDragging) return;
    const u = computeHeroUnit(this.vw, this.vh);
    const slotWidthPx = Math.max(130, 245 * u);
    this.dragOffsetSlots = -deltaXPx / slotWidthPx;
    this.continuousIndex = this.dragStartContinuous + this.dragOffsetSlots;
    this.syncPoolAssignments();
  }

  endDrag(extraMomentumSlots: number): void {
    if (!this.isDragging) return;
    this.isDragging = false;

    const snappedBase = Math.round(this.continuousIndex);
    const clampedMomentum = Math.max(-2, Math.min(2, extraMomentumSlots));
    let targetContinuous = snappedBase + clampedMomentum;

    const maxDeltaFromStart = 3;
    const deltaFromStart = targetContinuous - Math.round(this.dragStartContinuous);
    if (Math.abs(deltaFromStart) > maxDeltaFromStart) {
      targetContinuous =
        Math.round(this.dragStartContinuous) +
        Math.sign(deltaFromStart) * maxDeltaFromStart;
    }

    const dir = targetContinuous >= this.dragStartContinuous ? 1 : -1;
    this.animateToContinuous(targetContinuous, dir, CAROUSEL_SLIDE_DURATION_MS);
  }

  /**
   * Raycast against visible 3D packaging meshes at viewport coordinates.
   * Returns the signed slot offset (e.g. -2, -1, 0, +1, +2) if a package was hit.
   */
  pickSlotAtClientPoint(
    clientX: number,
    clientY: number,
    camera: THREE.Camera,
  ): number | null {
    if (this.clickableMeshes.length === 0) return null;

    this.pointerNdc.x = (clientX / Math.max(1, this.vw)) * 2 - 1;
    this.pointerNdc.y = -(clientY / Math.max(1, this.vh)) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);

    for (const hit of hits) {
      const obj = hit.object;
      if (!obj.visible || !obj.parent?.visible) continue;
      const slotOffset = obj.userData.poolSlotOffset;
      if (typeof slotOffset === 'number' && Math.abs(slotOffset) <= 3) {
        return slotOffset;
      }
    }
    return null;
  }

  /** Advance carousel & ProductTraveller animations across all 11 pooled 3D meshes */
  update(
    nowMs: number,
    traveller: ProductTraveller,
    cameraDistance = 1200,
  ): TravellerFrameResult | null {
    // 1. Advance slide animation
    if (this.slideActive) {
      const elapsed = nowMs - this.slideStartTime;
      const rawT = Math.min(1, Math.max(0, elapsed / this.slideDuration));
      const easedT = easeCarouselSlide(rawT);
      this.continuousIndex =
        this.slideFrom + (this.slideTo - this.slideFrom) * easedT;

      if (rawT >= 1) {
        this.continuousIndex = this.slideTo;
        this.slideActive = false;
      }
    }

    if (PRODUCTS.length === 0) return null;
    this.syncPoolAssignments();

    // Hide meshes cleanly before entrance is triggered (during cinematic intro)
    if (!this.entranceTriggered && !this.reducedMotion) {
      for (const entry of this.pool) {
        entry.mesh?.setOpacity(0, 0);
      }
      return null;
    }

    // 2. Entrance sweep progress (1700ms cubic-bezier(.16,1,.3,1))
    let entranceProgress = 1;
    if (!this.entranceDone && this.entranceStartTime !== null && !this.reducedMotion) {
      const raw = (nowMs - this.entranceStartTime) / ENTRANCE_PACKAGING_DURATION_MS;
      if (raw >= 1) {
        this.entranceDone = true;
        entranceProgress = 1;
      } else {
        entranceProgress = easePackagingEntrance(Math.max(0, raw));
      }
    }

    const u = computeHeroUnit(this.vw, this.vh);
    const isMobile = this.vw <= 820;
    const centerInt = Math.round(this.continuousIndex);
    const fractionalShift = this.continuousIndex - centerInt;
    const heroBaseY = isMobile ? 64 * u : 38 * u;

    // Pre-compute Anchor A pose for the active center mesh (slotOffset === 0)
    const centerEntry = this.pool.find((e) => e.slotOffset === 0) ?? null;
    const centerMesh = centerEntry?.mesh ?? null;
    const activeProduct = PRODUCTS[this.activeWrappedIndex] ?? PRODUCTS[0];
    const centerRatio = centerMesh?.heightRatio ?? 1.4;

    const centerSlotK = 0 - fractionalShift;
    const centerSlotPose = evaluateCarouselSlot(centerSlotK, u);
    const centerFloatY = this.reducedMotion
      ? 0
      : Math.sin(
          (nowMs / FLOAT_PERIOD_MS) * Math.PI * 2 +
            (centerEntry?.productIndex ?? 0) * 1.25,
        ) *
        (FLOAT_AMPLITUDE_U * u);

    const entranceInv = 1 - entranceProgress;
    const centerSweepX = entranceInv * (260 * u + Math.abs(centerSlotK) * 85 * u);
    const centerSweepY = -entranceInv * (140 * u);
    const centerSweepZ = -entranceInv * (240 * u);
    const centerSweepRotY = entranceInv * 0.65;

    let centerUniformScale = centerSlotPose.height / Math.max(0.2, centerRatio);
    if (centerRatio < 0.92) {
      const maxWidthForSlot = centerSlotPose.height * (isMobile ? 0.96 : 1.04);
      centerUniformScale = Math.min(centerUniformScale, maxWidthForSlot);
    }
    const centerRenderedHeight =
      centerUniformScale * centerRatio * (0.86 + 0.14 * entranceProgress);

    const centerWorldX = centerSlotPose.x + centerSweepX;
    const centerWorldY = heroBaseY + centerSlotPose.y + centerFloatY + centerSweepY;

    const anchorAPose: ProductTravellerPose = {
      screenX: this.vw / 2 + centerWorldX,
      screenY: this.vh / 2 - centerWorldY,
      productHeight: centerRenderedHeight,
      rotX: 0,
      rotY: centerSlotPose.rotYRad + centerSweepRotY,
      rotZ: centerSlotPose.rotZRad,
      depthZ: centerSlotPose.z + centerSweepZ,
      opacity: centerSlotPose.opacity * Math.min(1, entranceProgress * 1.45),
      scaleX: 1,
      scaleY: 1,
      shadowIntensity: 1,
      perspectiveXYBlend: 0,
    };

    // Evaluate ProductTraveller for Hero -> Discovery -> Shop Card (Anchor C)
    const travelResult = traveller.evaluate(
      nowMs,
      this.vw,
      this.vh,
      this.reducedMotion,
      anchorAPose,
      activeProduct.id,
      centerRatio,
      cameraDistance,
    );

    // Apply transforms across all 11 pooled meshes
    for (const entry of this.pool) {
      const mesh = entry.mesh;
      if (!mesh) continue;

      if (entry.slotOffset === 0) {
        // Persistent active product mesh driven continuously by ProductTraveller
        const p = travelResult.pose;
        const { worldX, worldY } = screenToWorldXY(
          p.screenX,
          p.screenY,
          this.vw,
          this.vh,
          p.depthZ,
          cameraDistance,
          p.perspectiveXYBlend,
        );
        const baseScale = p.productHeight / Math.max(0.2, mesh.heightRatio);
        mesh.group.position.set(worldX, worldY, p.depthZ);
        mesh.group.rotation.set(p.rotX, p.rotY, p.rotZ);
        mesh.group.scale.set(
          baseScale * p.scaleX,
          baseScale * p.scaleY,
          baseScale,
        );
        mesh.setOpacity(p.opacity, p.shadowIntensity);
        continue;
      }

      // All non-selected hero carousel products scroll with #flavors and fade using 1 - clamp(1.6 * p1, 0, 1)
      const k = entry.slotOffset - fractionalShift;
      const pose = evaluateCarouselSlot(k, u);

      const floatY = this.reducedMotion
        ? 0
        : Math.sin(
            (nowMs / FLOAT_PERIOD_MS) * Math.PI * 2 + entry.productIndex * 1.25,
          ) *
          (FLOAT_AMPLITUDE_U * u);

      const sweepX = entranceInv * (260 * u + Math.abs(k) * 85 * u);
      const sweepY = -entranceInv * (140 * u);
      const sweepZ = -entranceInv * (240 * u);
      const sweepRotY = entranceInv * 0.65;

      const heightRatio = mesh.heightRatio;
      let uniformScale = pose.height / Math.max(0.2, heightRatio);
      if (heightRatio < 0.92) {
        const maxWidthForSlot = pose.height * (isMobile ? 0.96 : 1.04);
        uniformScale = Math.min(uniformScale, maxWidthForSlot);
      }

      const finalScale = uniformScale * (0.86 + 0.14 * entranceProgress);

      mesh.group.position.set(
        pose.x + sweepX,
        heroBaseY + pose.y + floatY + sweepY + travelResult.scrollY,
        pose.z + sweepZ,
      );

      mesh.group.rotation.set(0, pose.rotYRad + sweepRotY, pose.rotZRad);
      mesh.group.scale.setScalar(finalScale);

      const finalOpacity =
        pose.opacity *
        travelResult.otherCarouselFade *
        Math.min(1, entranceProgress * 1.45);
      mesh.setOpacity(finalOpacity, travelResult.otherCarouselFade);
    }

    return travelResult;
  }

  /** Returns true if at least one pooled 3D packaging mesh is currently visible */
  hasAnyVisibleMesh(): boolean {
    for (const entry of this.pool) {
      if (entry.mesh && entry.mesh.group.visible) {
        return true;
      }
    }
    return false;
  }

  dispose(): void {
    for (const entry of this.pool) {
      if (entry.mesh) {
        this.root.remove(entry.mesh.group);
        entry.mesh.dispose();
        entry.mesh = null;
      }
    }
    this.clickableMeshes = [];
  }
}
