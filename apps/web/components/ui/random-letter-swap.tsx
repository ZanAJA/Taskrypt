"use client";

import type { CSSProperties } from "react";
import { useState } from "react";
import Link from "next/link";

type RandomLetterSwapProps = {
  label: string;
  href?: string;
  className?: string;
  active?: boolean;
  staggerDuration?: number;
  transition?: { duration?: number; type?: string };
  onClick?: () => void;
};

type LetterStyle = CSSProperties & {
  "--letter-delay": string;
  "--letter-drop": string;
  "--letter-duration": string;
};

const dropOffsets = [0.45, 0.9, 0.6, 1.05, 0.75];

export function RandomLetterSwap({
  label,
  href,
  className = "",
  active = false,
  staggerDuration = 0.025,
  transition,
  onClick
}: RandomLetterSwapProps) {
  const [animationCycle, setAnimationCycle] = useState(0);

  const playAnimation = () => {
    setAnimationCycle((current) => current + 1);
  };

  const content = (
    <span aria-hidden="true" className="inline-flex whitespace-nowrap">
      {[...label].map((character, index) => {
        const style = {
          "--letter-delay": `${index * staggerDuration}s`,
          "--letter-drop": `${dropOffsets[index % dropOffsets.length]}em`,
          "--letter-duration": `${Math.max(0.2, transition?.duration ?? 0.6)}s`
        } as LetterStyle;

        return (
          <span
            className={character === " " ? "nav-letter-space" : animationCycle > 0 ? "nav-letter nav-letter-fall" : "nav-letter"}
            key={`${animationCycle}-${label}-${index}`}
            style={style}
          >
            {character === " " ? "\u00a0" : character}
          </span>
        );
      })}
    </span>
  );

  const sharedProps = {
    "aria-label": label,
    "aria-current": active ? ("page" as const) : undefined,
    className: `random-letter-link ${active ? "is-active" : ""} ${className}`.trim(),
    onClick,
    onFocus: playAnimation,
    onPointerEnter: playAnimation
  };

  return href ? <Link href={href} {...sharedProps}>{content}</Link> : <button type="button" {...sharedProps}>{content}</button>;
}
