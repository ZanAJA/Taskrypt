"use client";

import { usePathname } from "next/navigation";
import { RandomLetterSwap } from "@/components/ui/random-letter-swap";

export const navItems = [
  { label: "Home", href: "/", match: (path: string) => path === "/" },
  { label: "Tasks", href: "/bounties", match: (path: string) => path === "/bounties" || path.startsWith("/bounties/") },
  { label: "Activity", href: "/activity", match: (path: string) => path === "/activity" },
  { label: "Workspace", href: "/workspace", match: (path: string) => path.startsWith("/workspace") },
  { label: "Help / FAQ", href: "/docs", match: (path: string) => path === "/docs" }
] as const;

export default function RandomLetterSwapNav({
  className = "",
  linkClassName = "",
  onNavigate
}: {
  className?: string;
  linkClassName?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname() || "/";

  return (
    <nav aria-label="Primary navigation" className={className}>
      {navItems.map((link) => (
        <RandomLetterSwap
          active={link.match(pathname)}
          className={`cursor-pointer font-medium text-sm ${linkClassName}`}
          href={link.href}
          key={link.href}
          label={link.label}
          onClick={onNavigate}
          staggerDuration={0.025}
          transition={{ duration: 0.42, type: "spring" }}
        />
      ))}
    </nav>
  );
}
