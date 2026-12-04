import { useEffect, useRef, useState } from 'react';
import { computeHeroTitleFontSize } from '../lib/carousel-math';

interface AnimatedProductTitleProps {
  title: string;
  vw: number;
  u: number;
  foregroundHex: string;
  reducedMotion: boolean;
}

/**
 * Oversized Archivo Black product headline with Web Animations API
 * per-letter outgoing (-110%, 300ms, 11ms stagger) and incoming (+110% -> 0,
 * 620ms, 120ms delay, 22ms stagger) choreography.
 */
export function AnimatedProductTitle({
  title,
  vw,
  u,
  foregroundHex,
  reducedMotion,
}: AnimatedProductTitleProps) {
  const [currentTitle, setCurrentTitle] = useState(title);
  const [exitingTitle, setExitingTitle] = useState<string | null>(null);
  const [transitionKey, setTransitionKey] = useState(0);

  const enteringRef = useRef<HTMLSpanElement | null>(null);
  const exitingRef = useRef<HTMLSpanElement | null>(null);
  const prevTitleRef = useRef(title);

  useEffect(() => {
    if (title === prevTitleRef.current) return;
    const previous = prevTitleRef.current;
    prevTitleRef.current = title;

    if (reducedMotion) {
      setExitingTitle(null);
      setCurrentTitle(title);
      return;
    }

    setExitingTitle(previous);
    setCurrentTitle(title);
    setTransitionKey((k) => k + 1);
  }, [title, reducedMotion]);

  // Animate outgoing letters via Web Animations API
  useEffect(() => {
    if (!exitingTitle || !exitingRef.current || reducedMotion) return;
    const chars = exitingRef.current.querySelectorAll<HTMLElement>('[data-char]');
    const animations: Animation[] = [];

    chars.forEach((charEl, idx) => {
      const anim = charEl.animate(
        [
          { transform: 'translate3d(0, 0%, 0)', opacity: 1 },
          { transform: 'translate3d(0, -110%, 0)', opacity: 0 },
        ],
        {
          duration: 300,
          delay: idx * 11,
          easing: 'cubic-bezier(.22, .8, .24, 1)',
          fill: 'forwards',
        },
      );
      animations.push(anim);
    });

    const totalExitMs = 300 + chars.length * 11 + 60;
    const timer = window.setTimeout(() => {
      setExitingTitle(null);
    }, totalExitMs);

    return () => {
      window.clearTimeout(timer);
      animations.forEach((a) => a.cancel());
    };
  }, [exitingTitle, transitionKey, reducedMotion]);

  // Animate incoming letters via Web Animations API
  useEffect(() => {
    if (transitionKey === 0 || !enteringRef.current || reducedMotion) return;
    const chars = enteringRef.current.querySelectorAll<HTMLElement>('[data-char]');
    const animations: Animation[] = [];

    chars.forEach((charEl, idx) => {
      const anim = charEl.animate(
        [
          { transform: 'translate3d(0, 110%, 0)', opacity: 0 },
          { transform: 'translate3d(0, 0%, 0)', opacity: 1 },
        ],
        {
          duration: 620,
          delay: 120 + idx * 22,
          easing: 'cubic-bezier(.16, 1, .3, 1)',
          fill: 'both',
        },
      );
      animations.push(anim);
    });

    return () => {
      animations.forEach((a) => a.cancel());
    };
  }, [currentTitle, transitionKey, reducedMotion]);

  const currentFontSize = computeHeroTitleFontSize(currentTitle, vw, u);
  const exitingFontSize = exitingTitle
    ? computeHeroTitleFontSize(exitingTitle, vw, u)
    : currentFontSize;

  const renderWordLetters = (text: string) => {
    const words = text.split(' ');
    return words.map((word, wordIdx) => (
      <span
        key={`${word}-${wordIdx}`}
        className="inline-flex whitespace-nowrap"
        style={{ marginRight: wordIdx < words.length - 1 ? '0.28em' : 0 }}
      >
        {Array.from(word).map((ch, charIdx) => (
          <span
            key={`${wordIdx}-${charIdx}`}
            data-char=""
            className="inline-block will-change-transform"
          >
            {ch}
          </span>
        ))}
      </span>
    ));
  };

  return (
    <div
      className="relative w-full overflow-hidden flex items-center justify-center"
      style={{ minHeight: `${Math.round(currentFontSize * 1.16)}px` }}
    >
      <h1
        data-testid="hero-product-title"
        aria-live="polite"
        className="font-display uppercase tracking-[-0.03em] leading-[0.98] text-center select-none transition-colors duration-300"
        style={{
          fontSize: `${currentFontSize}px`,
          color: foregroundHex,
        }}
      >
        <span className="sr-only">{currentTitle}</span>
        <span
          ref={enteringRef}
          key={`in-${transitionKey}`}
          aria-hidden="true"
          className="inline-flex flex-wrap items-center justify-center"
        >
          {renderWordLetters(currentTitle)}
        </span>
      </h1>

      {exitingTitle && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span
            ref={exitingRef}
            key={`out-${transitionKey}`}
            className="font-display uppercase tracking-[-0.03em] leading-[0.98] text-center inline-flex flex-wrap items-center justify-center"
            style={{
              fontSize: `${exitingFontSize}px`,
              color: foregroundHex,
            }}
          >
            {renderWordLetters(exitingTitle)}
          </span>
        </div>
      )}
    </div>
  );
}
