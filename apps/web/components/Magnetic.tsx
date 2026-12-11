"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  strength?: number;
  className?: string;
};

/**
 * Wraps its child element with a span that "magnetically" follows the cursor.
 * Listens to mousemove/mouseleave on the wrapper, writes translation into
 * CSS variables --mag-x / --mag-y, and CSS reads them via a transform on
 * `.magnetic-host`. The transition smooths the snap-back when the cursor
 * leaves.
 */
export function Magnetic({ children, strength = 0.22, className = "" }: Props) {
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let raf = 0;
    let targetX = 0;
    let targetY = 0;

    function apply() {
      el!.style.setProperty("--mag-x", `${targetX.toFixed(2)}px`);
      el!.style.setProperty("--mag-y", `${targetY.toFixed(2)}px`);
      raf = 0;
    }

    function onMove(event: MouseEvent) {
      const rect = el!.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const maxX = rect.width * 0.45;
      const maxY = rect.height * 0.6;
      targetX = clamp(dx * strength, -maxX, maxX);
      targetY = clamp(dy * strength, -maxY, maxY);
      if (!raf) raf = window.requestAnimationFrame(apply);
    }

    function onLeave() {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = window.requestAnimationFrame(apply);
    }

    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [strength]);

  return (
    <span ref={ref} className={`magnetic-host ${className}`.trim()}>
      {children}
    </span>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
