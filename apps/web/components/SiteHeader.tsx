"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { ConnectButton } from "@/components/ConnectButton";
import { MarketplaceNavigation } from "@/components/MarketplaceNavigation";
import RandomLetterSwapNav from "@/components/ui/m-random-letter-swap-1";
import { marketplaceCategories } from "@/lib/marketplace";

const postButtonClass =
  "header-action inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white transition";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isElevated, setIsElevated] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    const topMarker = document.getElementById("page-top-marker");
    if (!topMarker) return;

    const updateHeader = (atTop: boolean) => {
      const canScroll = document.documentElement.scrollHeight > window.innerHeight + 4;
      setIsElevated(canScroll && !atTop);
    };

    const observer = new IntersectionObserver(([entry]) => updateHeader(entry.isIntersecting), {
      rootMargin: "8px 0px 0px 0px",
      threshold: 0
    });
    observer.observe(topMarker);

    const resizeObserver = new ResizeObserver(() => {
      updateHeader(topMarker.getBoundingClientRect().top >= -8);
    });
    resizeObserver.observe(document.documentElement);

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [pathname]);

  return (
    <header
      className={`site-header fixed inset-x-0 top-0 z-50 ${isElevated ? "is-elevated" : "is-clear"}`}
    >
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="text-xl font-semibold tracking-[-0.045em] text-white" aria-label="Taskrypt home" onClick={() => setMenuOpen(false)}>
          Taskrypt<span className="text-mint">.</span>
        </Link>

        <MarketplaceNavigation />

        <div className="flex items-center gap-2">
          <div className="hidden sm:block"><ConnectButton /></div>
          <Link className={postButtonClass} href="/new" onClick={() => setMenuOpen(false)}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">Post task</span>
          </Link>
          <button
            type="button"
            className="header-action inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm font-semibold text-white md:hidden"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="mobile-nav border-t border-white/[0.08] px-5 py-3 md:hidden">
          <RandomLetterSwapNav
            className="mx-auto grid max-w-6xl gap-1"
            linkClassName="w-full rounded-lg px-3 py-2.5"
            onNavigate={() => setMenuOpen(false)}
          />
          <div className="mx-auto mt-3 max-w-6xl border-t border-white/[0.08] pt-3">
            <p className="px-3 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ash/70">Explore categories</p>
            <div className="mt-2 grid grid-cols-2 gap-1">
              {marketplaceCategories.map((category) => (
                <Link
                  className="rounded-lg px-3 py-2 text-sm text-ash transition hover:bg-white/[0.04] hover:text-white"
                  href={`/bounties?search=${encodeURIComponent(category.query)}`}
                  key={category.label}
                  onClick={() => setMenuOpen(false)}
                >
                  {category.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="mx-auto mt-2 max-w-6xl sm:hidden"><ConnectButton /></div>
        </div>
      ) : null}
    </header>
  );
}
