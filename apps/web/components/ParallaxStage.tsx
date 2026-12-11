"use client";

import { useEffect } from "react";

/**
 * Writes the current window scrollY to a CSS variable `--scroll-y` on <body>,
 * throttled to a single rAF per frame. CSS rules on the .world-* layers read
 * this variable to translateY at different rates, giving the backdrop depth.
 */
export function ParallaxStage() {
  useEffect(() => {
    let raf = 0;

    function apply() {
      const y = window.scrollY || 0;
      document.body.style.setProperty("--scroll-y", `${y}px`);
      raf = 0;
    }

    function onScroll() {
      if (raf) return;
      raf = window.requestAnimationFrame(apply);
    }

    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
