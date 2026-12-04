import { useEffect, useState } from 'react';
import { MOBILE_BREAKPOINT, computeHeroUnit } from '../lib/carousel-math';

export interface ViewportMetrics {
  vw: number;
  vh: number;
  isMobile: boolean;
  u: number;
}

function readViewport(): ViewportMetrics {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  return {
    vw,
    vh,
    isMobile: vw <= MOBILE_BREAKPOINT,
    u: computeHeroUnit(vw, vh),
  };
}

export function useViewport(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(readViewport);

  useEffect(() => {
    const onResize = () => setMetrics(readViewport());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return metrics;
}
