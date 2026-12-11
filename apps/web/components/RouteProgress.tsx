"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type ProgressPhase = "idle" | "loading" | "complete";

export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<ProgressPhase>("idle");
  const hasMounted = useRef(false);

  useEffect(() => {
    const start = () => setPhase("loading");

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const destination = new URL(anchor.href, window.location.href);
      const current = new URL(window.location.href);
      const changesPage = destination.origin === current.origin &&
        `${destination.pathname}${destination.search}` !== `${current.pathname}${current.search}`;

      if (changesPage) start();
    };

    const handleSubmit = (event: SubmitEvent) => {
      if (event.defaultPrevented || !(event.target instanceof HTMLFormElement)) return;
      const destination = new URL(event.target.action || window.location.href, window.location.href);
      if (destination.origin === window.location.origin) start();
    };

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit);
    window.addEventListener("popstate", start);

    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("submit", handleSubmit);
      window.removeEventListener("popstate", start);
    };
  }, []);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }

    setPhase("complete");
    const timeout = window.setTimeout(() => setPhase("idle"), 260);
    return () => window.clearTimeout(timeout);
  }, [pathname, searchParams]);

  return (
    <div className={`route-progress is-${phase}`} aria-hidden="true">
      <span />
    </div>
  );
}
