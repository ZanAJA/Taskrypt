"use client";

import * as React from "react";
import { cva } from "class-variance-authority";
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function NavigationMenu({
  className,
  children,
  viewport = true,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & { viewport?: boolean }) {
  return (
    <NavigationMenuPrimitive.Root
      className={cn("group/navigation-menu relative flex max-w-max flex-1 items-center justify-center", className)}
      data-slot="navigation-menu"
      data-viewport={viewport}
      {...props}
    >
      {children}
      {viewport ? <NavigationMenuViewport /> : null}
    </NavigationMenuPrimitive.Root>
  );
}

function NavigationMenuList({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.List>) {
  return (
    <NavigationMenuPrimitive.List
      className={cn("flex flex-1 list-none items-center justify-center gap-1", className)}
      data-slot="navigation-menu-list"
      {...props}
    />
  );
}

function NavigationMenuItem({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Item>) {
  return <NavigationMenuPrimitive.Item className={cn("relative", className)} data-slot="navigation-menu-item" {...props} />;
}

const navigationMenuTriggerStyle = cva(
  "inline-flex h-10 w-max items-center justify-center rounded-lg px-3 text-sm font-medium text-ash transition-colors hover:bg-white/[0.04] hover:text-white focus:bg-white/[0.04] focus:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint/70 data-[active=true]:bg-white/[0.05] data-[active=true]:text-white data-[state=open]:bg-white/[0.05] data-[state=open]:text-white"
);

function NavigationMenuTrigger({ className, children, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>) {
  return (
    <NavigationMenuPrimitive.Trigger
      className={cn(navigationMenuTriggerStyle(), className)}
      data-slot="navigation-menu-trigger"
      {...props}
    >
      {children}
    </NavigationMenuPrimitive.Trigger>
  );
}

function NavigationMenuContent({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Content>) {
  return (
    <NavigationMenuPrimitive.Content
      className={cn("left-0 top-0 w-full p-2 md:absolute md:w-auto", className)}
      data-slot="navigation-menu-content"
      {...props}
    />
  );
}

function NavigationMenuViewport({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>) {
  return (
    <div className="absolute left-1/2 top-full z-50 flex -translate-x-1/2 justify-center">
      <NavigationMenuPrimitive.Viewport
        className={cn(
          "navigation-menu-viewport relative mt-2 h-[var(--radix-navigation-menu-viewport-height)] w-[var(--radix-navigation-menu-viewport-width)] origin-top-center overflow-hidden rounded-2xl border border-white/10 bg-[#080d17] text-white shadow-[0_28px_90px_rgba(0,0,0,0.55)]",
          className
        )}
        data-slot="navigation-menu-viewport"
        {...props}
      />
    </div>
  );
}

function NavigationMenuLink({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Link>) {
  return (
    <NavigationMenuPrimitive.Link
      className={cn(
        "flex flex-col gap-1 rounded-xl p-3 text-sm transition-colors hover:bg-mint/[0.07] hover:text-white focus:bg-mint/[0.07] focus:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint/70",
        className
      )}
      data-slot="navigation-menu-link"
      {...props}
    />
  );
}

function NavigationMenuIndicator({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Indicator>) {
  return (
    <NavigationMenuPrimitive.Indicator
      className={cn("top-full z-[1] flex h-2 items-end justify-center overflow-hidden", className)}
      data-slot="navigation-menu-indicator"
      {...props}
    >
      <div className="relative top-1 h-2 w-2 rotate-45 rounded-sm border-l border-t border-white/10 bg-[#080d17]" />
    </NavigationMenuPrimitive.Indicator>
  );
}

export {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuContent,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuIndicator,
  NavigationMenuViewport,
  navigationMenuTriggerStyle
};
