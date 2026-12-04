import { stepSmoothScroll } from './discovery-math';

/**
 * Restrained desktop smooth scrolling controller.
 * - Uses exponential interpolation: current += (target - current) * (1 - exp(-dt / 120))
 * - Stops within 0.5px of target
 * - Preserves browser zoom (ctrl/meta wheel), touch scrolling, keyboard nav, and scrollable modals
 * - Respects prefers-reduced-motion and intro scroll locks without creating scroll traps
 */
export class DesktopSmoothScroller {
  private currentY = 0;
  private targetY = 0;
  private rafId = 0;
  private lastTimeMs = 0;
  private enabled = true;
  private locked = false;
  private isProgrammatic = false;

  constructor() {
    if (typeof window === 'undefined') return;
    this.currentY = window.scrollY || 0;
    this.targetY = this.currentY;
    window.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('scroll', this.handleNativeScroll, { passive: true });
    window.addEventListener('keydown', this.handleKeyDown, { passive: true });
    window.addEventListener('resize', this.handleResize, { passive: true });
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAnimation();
    }
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.stopAnimation();
      this.currentY = window.scrollY || 0;
      this.targetY = this.currentY;
    }
  }

  private getMaxScrollY(): number {
    return Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );
  }

  private hasScrollableAncestor(target: EventTarget | null): boolean {
    let el = target as HTMLElement | null;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.getAttribute('data-native-scroll') === 'true') {
        return true;
      }
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 2
      ) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  private handleWheel = (event: WheelEvent): void => {
    if (!this.enabled || this.locked) return;
    // Preserve browser pinch/ctrl zoom and horizontal gestures
    if (event.ctrlKey || event.metaKey) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.4) return;
    if (this.hasScrollableAncestor(event.target)) return;

    // Normalize line/page wheel deltas to CSS pixels
    let deltaPx = event.deltaY;
    if (event.deltaMode === 1) deltaPx *= 28;
    else if (event.deltaMode === 2) deltaPx *= window.innerHeight * 0.85;

    event.preventDefault();

    if (!this.rafId) {
      this.currentY = window.scrollY || 0;
      this.targetY = this.currentY;
    }

    const maxScroll = this.getMaxScrollY();
    this.targetY = Math.max(0, Math.min(maxScroll, this.targetY + deltaPx));
    this.startAnimation();
  };

  private handleNativeScroll = (): void => {
    if (this.isProgrammatic) return;
    // If user drags scrollbar or uses touch/keyboard, immediately yield to native scroll
    if (this.rafId) {
      const actual = window.scrollY || 0;
      if (Math.abs(actual - this.currentY) > 6) {
        this.stopAnimation();
        this.currentY = actual;
        this.targetY = actual;
      }
    } else {
      this.currentY = window.scrollY || 0;
      this.targetY = this.currentY;
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (
      event.key === 'PageDown' ||
      event.key === 'PageUp' ||
      event.key === 'Home' ||
      event.key === 'End' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === ' '
    ) {
      this.stopAnimation();
    }
  };

  private handleResize = (): void => {
    const maxScroll = this.getMaxScrollY();
    this.targetY = Math.max(0, Math.min(maxScroll, this.targetY));
    this.currentY = Math.max(0, Math.min(maxScroll, window.scrollY || 0));
  };

  /** Smoothly animate to a target Y position (or jump immediately when disabled/reduced-motion) */
  scrollToY(y: number, immediate = false): void {
    const maxScroll = this.getMaxScrollY();
    const clamped = Math.max(0, Math.min(maxScroll, y));
    if (immediate || !this.enabled) {
      this.stopAnimation();
      this.currentY = clamped;
      this.targetY = clamped;
      window.scrollTo({ top: clamped, behavior: 'auto' });
      return;
    }
    this.currentY = window.scrollY || 0;
    this.targetY = clamped;
    this.startAnimation();
  }

  private startAnimation(): void {
    if (this.rafId) return;
    this.lastTimeMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private stopAnimation(): void {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick = (nowMs: number): void => {
    this.rafId = 0;
    if (!this.enabled || this.locked) return;

    const dt = Math.max(1, nowMs - this.lastTimeMs);
    this.lastTimeMs = nowMs;

    const { next, settled } = stepSmoothScroll(this.currentY, this.targetY, dt);
    this.currentY = next;

    this.isProgrammatic = true;
    window.scrollTo(0, next);
    this.isProgrammatic = false;

    if (!settled) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  };

  dispose(): void {
    this.stopAnimation();
    if (typeof window === 'undefined') return;
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('scroll', this.handleNativeScroll);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleResize);
  }
}
