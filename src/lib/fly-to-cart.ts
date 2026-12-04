import type { BoxRect } from './shop-math';

export interface FlyToCartOptions {
  imageSrc: string;
  fallbackSrc?: string;
  sourceRect: BoxRect;
  targetRect: BoxRect | null;
  reducedMotion: boolean;
  onComplete?: () => void;
}

/**
 * Reusable 900ms curved fly-to-cart utility (Web Animations API).
 * Designed for both Part 03 individual products and Part 04 custom bundles.
 * Renders a temporary fixed-position packaging <img> at z-index: 70
 * above the WebGL canvas and removes itself reliably upon completion.
 */
export function launchFlyToCartAnimation({
  imageSrc,
  fallbackSrc,
  sourceRect,
  targetRect,
  reducedMotion,
  onComplete,
}: FlyToCartOptions): void {
  if (reducedMotion || typeof document === 'undefined' || !targetRect) {
    onComplete?.();
    return;
  }

  if (sourceRect.width < 4 || sourceRect.height < 4) {
    onComplete?.();
    return;
  }

  const img = document.createElement('img');
  img.src = imageSrc;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('data-testid', 'fly-to-cart-sprite');
  img.referrerPolicy = 'no-referrer';
  img.draggable = false;

  if (fallbackSrc) {
    img.onerror = () => {
      if (img.src !== fallbackSrc) {
        img.src = fallbackSrc;
      }
    };
  }

  Object.assign(img.style, {
    position: 'fixed',
    left: `${sourceRect.left}px`,
    top: `${sourceRect.top}px`,
    width: `${sourceRect.width}px`,
    height: `${sourceRect.height}px`,
    objectFit: 'contain',
    pointerEvents: 'none',
    zIndex: '70',
    margin: '0',
    transformOrigin: 'center center',
    willChange: 'transform, opacity',
    filter: 'drop-shadow(0 18px 28px rgba(29, 26, 34, 0.24))',
  });

  document.body.appendChild(img);

  const startCenterX = sourceRect.left + sourceRect.width / 2;
  const startCenterY = sourceRect.top + sourceRect.height / 2;
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  const dx = targetCenterX - startCenterX;
  const dy = targetCenterY - startCenterY;

  // Curved upward arc apex at 45%
  const arcLiftPx = Math.min(160, Math.max(76, Math.hypot(dx, dy) * 0.2));
  const midX = dx * 0.52;
  const midY = Math.min(0, dy * 0.45) - arcLiftPx;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    img.remove();
    onComplete?.();
  };

  if (typeof img.animate !== 'function') {
    cleanup();
    return;
  }

  const anim = img.animate(
    [
      {
        transform: 'translate3d(0px, 0px, 0px) scale(1) rotate(0deg)',
        opacity: 1,
      },
      {
        transform: `translate3d(${midX.toFixed(1)}px, ${midY.toFixed(1)}px, 0px) scale(0.68) rotate(-10deg)`,
        opacity: 0.95,
        offset: 0.45,
      },
      {
        transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px) scale(0.18) rotate(-18deg)`,
        opacity: 0.15,
      },
    ],
    {
      duration: 900,
      easing: 'cubic-bezier(.5, 0, .2, 1)',
      fill: 'forwards',
    },
  );

  const failsafe = window.setTimeout(cleanup, 1200);
  anim.onfinish = () => {
    window.clearTimeout(failsafe);
    cleanup();
  };
  anim.oncancel = () => {
    window.clearTimeout(failsafe);
    cleanup();
  };
}
