"use client";

import { useEffect, useRef } from "react";

type Pt = { x: number; y: number; t: number };

export function CursorTrail() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pts: Pt[] = [];
    const LIFE = 1100; // ms each point lives
    let raf: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const onMove = ({ clientX: x, clientY: y }: MouseEvent) => {
      pts.push({ x, y, t: performance.now() });
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const now = performance.now();

      // remove expired points from the front
      while (pts.length > 0 && now - pts[0].t > LIFE) {
        pts.shift();
      }

      for (const pt of pts) {
        const age = (now - pt.t) / LIFE; // 0 = fresh, 1 = dead
        const alpha = (1 - age) ** 2;    // quadratic fade
        const r = 32 * (1 - age * 0.55);

        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        g.addColorStop(0,   `rgba(230, 250, 255, ${alpha * 0.6})`);
        g.addColorStop(0.3, `rgba(120, 210, 255, ${alpha * 0.35})`);
        g.addColorStop(1,   `rgba(30,  90,  240, 0)`);

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 9996, mixBlendMode: "screen" }}
    />
  );
}
