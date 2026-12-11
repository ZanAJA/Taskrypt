"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { marketplaceCategories } from "@/lib/marketplace";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Home" },
  { href: "/workspace", label: "Workspace" },
  { href: "/activity", label: "Activity" },
  { href: "/docs", label: "Help / FAQ" }
] as const;

export function MarketplaceNavigation() {
  const pathname = usePathname() || "/";

  return (
    <NavigationMenu className="hidden md:flex">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuLink asChild active={pathname === "/"} className={navigationMenuTriggerStyle()}>
            <Link href="/">Home</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <NavigationMenuTrigger data-active={pathname.startsWith("/bounties") || undefined}>Tasks</NavigationMenuTrigger>
          <NavigationMenuContent>
            <div className="w-[min(38rem,calc(100vw-3rem))] p-2">
              <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {marketplaceCategories.map((category) => (
                  <li key={category.label}>
                    <NavigationMenuLink asChild>
                      <Link className="min-h-12 justify-center font-medium text-white" href={`/bounties?search=${encodeURIComponent(category.query)}`}>
                        {category.label}
                      </Link>
                    </NavigationMenuLink>
                  </li>
                ))}
              </ul>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>

        {links.slice(1).map((link) => (
          <NavigationMenuItem key={link.href}>
            <NavigationMenuLink asChild active={pathname === link.href || pathname.startsWith(`${link.href}/`) || (link.href === "/workspace" && pathname.startsWith("/builders/"))} className={cn(navigationMenuTriggerStyle())}>
              <Link href={link.href}>{link.label}</Link>
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
