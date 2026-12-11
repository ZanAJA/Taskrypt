"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "article" | "header" | "li" | "p" | "span";
  threshold?: number;
  rootMargin?: string;
  style?: CSSProperties;
};

export function Reveal({
  children,
  className = "",
  delay = 0,
  as = "div",
  threshold = 0.15,
  rootMargin = "0px 0px -10% 0px",
  style: extraStyle
}: Props) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;

    // Add the hidden base class only once JS is running, so server-rendered
    // markup stays visible without JavaScript. Mirrors ScrollReveal, which
    // also applies its own hide class imperatively on mount.
    el.classList.add("reveal");
    // Resolve the first frame synchronously so content already on screen is
    // never painted in the hidden state.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add("is-visible");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            target.classList.add("is-visible");
            continue;
          }
          // Only fade back out when the user has scrolled UP past the element
          // (it now sits below the viewport). Leave it visible once passed.
          if (entry.boundingClientRect.top > 0) {
            target.classList.remove("is-visible");
          }
        }
      },
      { threshold, rootMargin }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      el.classList.remove("reveal", "is-visible");
    };
  }, [threshold, rootMargin]);

  const Tag = as as unknown as "div";
  const style = {
    "--reveal-delay": `${delay}ms`,
    ...(extraStyle ?? {})
  } as CSSProperties;

  return (
    <Tag
      ref={ref as unknown as React.RefObject<HTMLDivElement>}
      className={className}
      style={style}
    >
      {children}
    </Tag>
  );
}
