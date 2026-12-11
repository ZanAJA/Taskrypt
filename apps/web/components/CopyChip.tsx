"use client";

import { useState } from "react";

interface CopyChipProps {
  value: string;
  display?: React.ReactNode;
  label?: string;
  className?: string;
}

type CopyState = "idle" | "copied" | "failed";

export function CopyChip({ value, display, label, className = "" }: CopyChipProps) {
  const [state, setState] = useState<CopyState>("idle");

  const copy = async () => {
    try {
      // Unavailable over plain HTTP and when the permission is denied.
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1800);
  };

  const what = label ?? value;

  return (
    <button
      type="button"
      onClick={copy}
      title={state === "copied" ? "Copied!" : state === "failed" ? "Copy failed" : `Copy ${what}`}
      aria-label={`Copy ${what}`}
      className={`inline-flex items-center gap-1.5 transition-colors hover:text-mint group ${className}`}
    >
      <span>{display ?? value}</span>
      <span
        className={`text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors group-hover:text-mint ${
          state === "failed" ? "text-magenta" : "text-ash"
        }`}
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Select manually" : "Copy"}
      </span>
      <span className="sr-only" role="status">
        {state === "copied" ? `${what} copied to clipboard` : ""}
        {state === "failed" ? "Copying failed. Select the text manually." : ""}
      </span>
    </button>
  );
}
