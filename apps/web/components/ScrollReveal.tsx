"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const REVEAL_SELECTOR = [
  "main section",
  "main > article",
  "main > footer",
  "[data-scroll-reveal]"
].join(",");

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    let innerFrame = 0;
    let dispose = () => {};

    const startTimer = window.setTimeout(() => {
      innerFrame = window.requestAnimationFrame(() => {
        const root = document.documentElement;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const registered = new Set<HTMLElement>();
        root.classList.add("scroll-reveal-ready");

        if (reducedMotion || typeof IntersectionObserver === "undefined") {
          document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((section) => {
            if (section.dataset.scrollReveal === "off") return;
            section.classList.add("scroll-reveal-section", "is-revealed");
            registered.add(section);
          });
          dispose = () => {
            registered.forEach((section) => section.classList.remove("scroll-reveal-section", "is-revealed"));
            root.classList.remove("scroll-reveal-ready");
          };
          return;
        }

        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const section = entry.target as HTMLElement;
              section.classList.add("is-revealed");
              observer.unobserve(section);
            });
          },
          { threshold: 0.08, rootMargin: "0px 0px -8% 0px" }
        );

        const registerSections = (scope: ParentNode = document) => {
          scope.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((section) => {
            if (section.dataset.scrollReveal === "off" || section.classList.contains("scroll-reveal-section")) return;
            section.classList.add("scroll-reveal-section");
            registered.add(section);
            observer.observe(section);
          });
        };

        registerSections();
        const mutations = new MutationObserver((records) => {
          if (records.some((record) => record.addedNodes.length > 0)) registerSections();
        });
        mutations.observe(document.body, { childList: true, subtree: true });

        dispose = () => {
          mutations.disconnect();
          observer.disconnect();
          registered.forEach((section) => section.classList.remove("scroll-reveal-section", "is-revealed"));
          root.classList.remove("scroll-reveal-ready");
        };
      });
    }, 650);

    return () => {
      window.clearTimeout(startTimer);
      window.cancelAnimationFrame(innerFrame);
      dispose();
    };
  }, [pathname]);

  return null;
}
