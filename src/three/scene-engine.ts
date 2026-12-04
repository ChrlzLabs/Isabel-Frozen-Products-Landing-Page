import * as THREE from 'three';
import {
  MOBILE_BREAKPOINT,
  computeCameraParams,
} from '../lib/carousel-math';
import { TextureManager } from './texture-manager';
import {
  ProductCarousel,
  type ProductCarouselCallbacks,
} from './product-carousel';
import {
  ProductTraveller,
  type AnchorCProvider,
  type TravellerFrameResult,
} from './travelling-controller';

export interface SceneEngineOptions extends ProductCarouselCallbacks {
  canvas: HTMLCanvasElement;
  onWebGLUnavailable?: () => void;
  onReady?: () => void;
  onTravellerFrame?: (result: TravellerFrameResult) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

/**
 * Single persistent global Three.js WebGL renderer & shared animation loop
 * mounted to #gl across the entire Isabel Frozen Products experience.
 */
export class GlobalSceneEngine {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly textureManager: TextureManager;
  readonly carousel: ProductCarousel;
  readonly traveller: ProductTraveller;

  private readonly canvas: HTMLCanvasElement;
  private readonly isSoftwareGl: boolean;
  private readonly onTravellerFrame?: (result: TravellerFrameResult) => void;
  private frameId = 0;
  private timerId = 0;
  private disposed = false;
  private reducedMotion = false;
  private contextLost = false;
  private pageHidden = false;
  private canvasClearedWhileIdle = false;

  constructor(options: SceneEngineOptions) {
    this.canvas = options.canvas;
    this.onTravellerFrame = options.onTravellerFrame;
    this.isSoftwareGl = detectSoftwareWebGL();

    if (!this.isSoftwareGl) {
      document.documentElement.classList.add('has-hw-gl');
    } else {
      document.documentElement.classList.remove('has-hw-gl');
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cam = computeCameraParams(vw, vh);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      cam.fovDeg,
      cam.aspect,
      cam.near,
      cam.far,
    );
    this.camera.position.set(0, 0, cam.distance);
    this.camera.lookAt(0, 0, 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      options.onWebGLUnavailable?.();
      throw new Error('WebGL initialization failed');
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x000000, 0);
    this.updatePixelRatio(vw);
    this.renderer.setSize(vw, vh, false);

    // Calibrated physical lighting rig for Three.js r187 (1/π Lambert normalization):
    // Removing HDR RoomEnvironment eliminates blown-out white IBL reflections while
    // Ambient (2.58) + Directional (0.72 at (-1.2, 1.3, 1.6)) yields ~0.98x diffuse
    // fidelity against the original WebP packaging artwork with subtle 3D form shading.
    const ambientLight = new THREE.AmbientLight(0xffffff, 2.58);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.72);
    directionalLight.position.set(-1.2, 1.3, 1.6);
    this.scene.add(directionalLight);

    this.textureManager = new TextureManager();
    this.textureManager.setMaxAnisotropy(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.traveller = new ProductTraveller();
    this.carousel = new ProductCarousel(this.textureManager, {
      onActiveIndexChange: options.onActiveIndexChange,
      onSlideStart: options.onSlideStart,
    });
    this.carousel.setViewport(vw, vh);
    this.scene.add(this.carousel.root);

    this.bindEvents();

    // Preload real front & back textures and extract packaging colors
    void this.textureManager
      .preloadAll((bundle) => {
        if (this.disposed) return;
        this.carousel.onProductBundleReady(bundle);
      })
      .then(() => {
        if (!this.disposed) {
          options.onReady?.();
        }
      });

    this.scheduleNextFrame();
  }

  private updatePixelRatio(vw: number): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr = vw <= MOBILE_BREAKPOINT ? 1.75 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.carousel.setReducedMotion(reduced);
  }

  triggerHeroEntrance(): void {
    this.carousel.triggerEntrance();
  }

  setDiscoveryElements(
    sectionEl: HTMLElement | null,
    anchorEl: HTMLElement | null,
  ): void {
    this.traveller.setDiscoveryElements(sectionEl, anchorEl);
  }

  setAnchorCProvider(provider: AnchorCProvider | null): void {
    this.traveller.setAnchorCProvider(provider);
  }

  pickCarouselSlot(clientX: number, clientY: number): number | null {
    // Only allow hero carousel raycasting when traveller is in hero range
    if (this.traveller.getLatestMetrics().p1 > 0.15) return null;
    return this.carousel.pickSlotAtClientPoint(clientX, clientY, this.camera);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cam = computeCameraParams(vw, vh);

    this.camera.fov = cam.fovDeg;
    this.camera.aspect = cam.aspect;
    this.camera.near = cam.near;
    this.camera.far = cam.far;
    this.camera.position.set(0, 0, cam.distance);
    this.camera.updateProjectionMatrix();

    this.updatePixelRatio(vw);
    this.renderer.setSize(vw, vh, false);
    this.carousel.setViewport(vw, vh);
  };

  private handleVisibilityChange = (): void => {
    this.pageHidden = document.hidden;
    if (!this.pageHidden && !this.disposed && !this.frameId && !this.timerId) {
      this.scheduleNextFrame();
    }
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false,
    );
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext();
    if (gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      let polls = 0;
      const poll = () => {
        this.frameId = 0;
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        polls += 1;
        const state = sync
          ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
          : gl.SIGNALED;
        if (state === gl.UNSIGNALED && polls < 12) {
          this.frameId = window.requestAnimationFrame(poll);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(() => {
            this.timerId = 0;
            if (!this.disposed) {
              this.frameId = window.requestAnimationFrame(cb);
            }
          }, 48);
        }
      };
      this.frameId = window.requestAnimationFrame(poll);
    } else {
      this.timerId = window.setTimeout(() => {
        this.timerId = 0;
        if (!this.disposed) {
          this.frameId = window.requestAnimationFrame(cb);
        }
      }, 64);
    }
  }

  private tick = (): void => {
    this.frameId = 0;
    if (this.disposed || this.pageHidden || this.contextLost) return;

    const nowMs = performance.now();
    const travelResult = this.carousel.update(
      nowMs,
      this.traveller,
      this.camera.position.z,
    );
    if (travelResult && this.onTravellerFrame) {
      this.onTravellerFrame(travelResult);
    }

    if (this.carousel.hasAnyVisibleMesh()) {
      this.canvasClearedWhileIdle = false;
      this.renderer.render(this.scene, this.camera);
    } else if (!this.canvasClearedWhileIdle) {
      this.renderer.clear();
      this.canvasClearedWhileIdle = true;
    }
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed || this.pageHidden || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.timerId);
    this.frameId = 0;
    this.timerId = 0;

    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.carousel.dispose();
    this.textureManager.dispose();
    this.renderer.dispose();
  }
}
