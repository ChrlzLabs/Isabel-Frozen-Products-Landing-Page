import { useEffect, useState } from 'react';
import { SECTION_ANCHORS, type SectionAnchor } from '../data/products';

export interface ScrollState {
  activeSection: SectionAnchor['id'];
  heroScrollProgress: number;
  isScrolled: boolean;
}

/**
 * Tracks active navigation anchor cleanly across normal and tall sticky sections
 * (like the 500vh #inside discovery section) via viewport-midline + IntersectionObserver.
 */
export function useScrollProgress(
  onHeroProgress?: (progress: number) => void,
): ScrollState {
  const [activeSection, setActiveSection] = useState<SectionAnchor['id']>('flavors');
  const [heroScrollProgress, setHeroScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const computeActiveAnchor = (): SectionAnchor['id'] => {
      const probeY = window.innerHeight * 0.42;
      let current: SectionAnchor['id'] = 'flavors';
      for (const anchor of SECTION_ANCHORS) {
        const el = document.getElementById(anchor.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          return anchor.id;
        }
        if (rect.top <= probeY) {
          current = anchor.id;
        }
      }
      return current;
    };

    const updateScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const vh = Math.max(1, window.innerHeight);
      const progress = Math.max(0, Math.min(1.5, scrollY / vh));
      setHeroScrollProgress(progress);
      setIsScrolled(scrollY > 24);
      setActiveSection(computeActiveAnchor());
      onHeroProgress?.(progress);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    const observer = new IntersectionObserver(
      () => {
        setActiveSection(computeActiveAnchor());
      },
      { threshold: [0, 0.1, 0.5] },
    );

    for (const anchor of SECTION_ANCHORS) {
      const el = document.getElementById(anchor.id);
      if (el) observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      observer.disconnect();
    };
  }, [onHeroProgress]);

  return { activeSection, heroScrollProgress, isScrolled };
}
