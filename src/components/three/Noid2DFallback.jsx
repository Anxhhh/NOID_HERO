import { useEffect, useRef } from 'react';
import { NOID_DOT_RADIUS, NOID_LOGO_DOTS } from '../../data/noidLogoDots';

export default function Noid2DFallback({ isMobile, reducedMotion }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    const pointer = { x: 0, y: 0 };
    const stars = Array.from({ length: isMobile ? 70 : 160 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() > 0.8 ? 3 : 2,
      phase: Math.random() * Math.PI * 2,
      red: Math.random() > 0.82,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointer = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });

    const render = (timeMs) => {
      const t = timeMs * 0.001;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const alpha = reducedMotion ? 0.6 : 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.5 + s.phase));
        ctx.fillStyle = s.red ? `rgba(255, 26, 26, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
        const sx = Math.round(s.x * w - pointer.x * 12);
        const sy = Math.round(s.y * h + pointer.y * 8);
        ctx.fillRect(sx, sy, s.size, s.size);
      }

      const logoWidth = isMobile ? Math.min(w * 0.76, 320) : Math.min(w * 0.44, 520);
      const centerX = w / 2 + (reducedMotion ? 0 : pointer.x * 12);
      const centerY = h * (isMobile ? 0.24 : 0.25) - (reducedMotion ? 0 : pointer.y * 8);
      const r = Math.max(1.8, NOID_DOT_RADIUS * 0.68 * logoWidth);

      ctx.shadowColor = 'rgba(255, 26, 26, 0.65)';
      ctx.shadowBlur = 12;
      for (const [nx, ny] of NOID_LOGO_DOTS) {
        const cx = centerX + nx * logoWidth;
        const cy = centerY - ny * logoWidth;
        const dist = Math.hypot(nx - pointer.x * 0.5, ny - pointer.y * 0.25);
        const lit = Math.max(0.25, 1 - dist * 2.2);
        ctx.fillStyle = `rgba(255, 26, 26, ${lit})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [isMobile, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
