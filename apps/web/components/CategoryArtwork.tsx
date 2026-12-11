import { useId } from "react";

/**
 * Line icons drawn to match the homepage category artwork: mint → ice → pink
 * stroke, no fill, round caps. The outer ring lives on `.category-button` so
 * this SVG is only the glyph inside.
 */
const paths = [
  "M20 20 8 32l12 12M44 20l12 12-12 12M38 10 26 54",
  "M34 8H14a4 4 0 0 0-4 4v40a4 4 0 0 0 4 4h21M34 8v14h14L34 8ZM19 30h12M19 38h12M19 46h6M48 31l-9 14 9 5 9-5-9-14ZM39 49l9 9 9-9",
  "M27 55C12 54 5 43 8 29S25 6 39 9s16 11 9 17c-5 4-13 2-16 8-4 7 6 12-5 21ZM39 43l16-24c4-5 7-3 4 2L45 47l-6-4ZM19 29h.1M25 19h.1M36 17h.1",
  "M11 17c0-10 39-10 39 0s-39 10-39 0ZM11 17v29c0 7 15 9 23 7M11 31c0 7 30 9 39 0V17M40 47v9M49 40v16M58 32v24",
  "M32 18C23 9 13 9 7 10v39c10-2 18 1 25 7 7-6 15-9 25-7V10c-6-1-16-1-25 8ZM32 18v38M15 23l10 3M15 32l10 3M40 26l9-3M40 35l9-3",
  "M32 7C22 14 13 16 9 17v19c0 11 12 18 23 23 11-5 23-12 23-23V17c-4-1-13-3-23-10ZM38 31a6 6 0 1 0-12 0 6 6 0 0 0 12 0ZM32 37v9"
];

export function CategoryArtwork({ index }: { index: number }) {
  const id = useId();
  const gradient = `url(#${id})`;
  return (
    <svg className="category-artwork" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--category-mint)" />
          <stop offset=".48" stopColor="var(--category-ice)" />
          <stop offset="1" stopColor="var(--category-pink)" />
        </linearGradient>
      </defs>
      <path
        d={paths[index] ?? paths[0]}
        stroke={gradient}
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
