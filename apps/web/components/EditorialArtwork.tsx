import Image from "next/image";

export type EditorialVariant = "network" | "orbit" | "facets" | "horizon";

const ARTWORK: Record<EditorialVariant, string> = {
  network: "/aurora-network.png",
  orbit: "/aurora-orbit.png",
  facets: "/aurora-facets.png",
  horizon: "/aurora-horizon.png"
};

/**
 * Fixed, full-bleed page backdrop for `.page-art-surface` routes. The wrapper is
 * `position: fixed; z-index: -1` (see visual-refresh.css), so it paints above the
 * surface background but behind all page content.
 */
export function EditorialArtwork({ variant = "horizon" }: { variant?: EditorialVariant }) {
  return (
    <div className="page-artwork" aria-hidden="true">
      {/* Always above the fold, so it wins the LCP race regardless; preloading
          it keeps that paint from waiting on the page's JS chunks. */}
      <Image
        src={ARTWORK[variant]}
        alt=""
        fill
        priority
        quality={70}
        sizes="100vw"
        className="aurora-network-image"
      />
      <span className="page-artwork-veil" />
    </div>
  );
}
