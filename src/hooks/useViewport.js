import { useEffect, useState } from 'react';

export function useViewport() {
  const [viewport, setViewport] = useState(() => {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 800, isMobile: false, isTablet: false };
    }
    const w = window.innerWidth;
    return {
      width: w,
      height: window.innerHeight,
      isMobile: w < 768,
      isTablet: w >= 768 && w < 1024,
    };
  });

  useEffect(() => {
    let rafId = 0;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const w = window.innerWidth;
        setViewport({
          width: w,
          height: window.innerHeight,
          isMobile: w < 768,
          isTablet: w >= 768 && w < 1024,
        });
      });
    };

    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return viewport;
}
