import Image from "next/image";
import type { CSSProperties } from "react";

/** Pass the original transparent logo asset; its alpha channel defines the mask. */
export function AnimatedLogoIcon({ src, preserveDetails = true }: { src: string; preserveDetails?: boolean }) {
  return <span className="logo-icon" aria-hidden="true" style={{"--logo-mask": `url(${JSON.stringify(src)})`} as CSSProperties}>
    <span className="logo-icon-light">
      <span className="logo-aurora" />
      {preserveDetails && <Image src={src} alt="" width={40} height={40} className="logo-original" unoptimized />}
    </span>
  </span>;
}
