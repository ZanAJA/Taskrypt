import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Suspense } from "react";
import "./globals.css";
import "./shell.css";
import "./editorial.css";
import "./sidebar-aurora.css";
import "./overview-reference.css";
import "./application-theme.css";
import "./product-polish.css";
import "./visual-refresh.css";
import "./chat.css";
import "./data-viz.css";
import "./ambient-depth.css";
import "./light-mode.css";
import { Providers } from "./providers";
import { AppShell } from "@/components/AppShell";
import { RouteProgress } from "@/components/RouteProgress";
import { ScrollReveal } from "@/components/ScrollReveal";

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  variable: "--font-space-grotesk",
  weight: "400 700",
  display: "swap"
});

const spaceMono = localFont({
  src: [
    { path: "./fonts/space-mono-regular-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/space-mono-bold-latin.woff2", weight: "700", style: "normal" }
  ],
  variable: "--font-space-mono",
  display: "swap"
});

const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://taskrypt-bounty-board.izyannoor123.chatgpt.site"
);

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: "Taskrypt — Escrow-backed work", template: "%s · Taskrypt" },
  description: "Fund clear outcomes, match with skilled builders, and release escrow-backed payment on proof.",
  openGraph: {
    title: "Taskrypt — Escrow-backed work",
    description: "Fund clear outcomes and release payment on proof.",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Taskrypt — Escrow-backed work. Transparent by design." }]
  },
  twitter: {
    card: "summary_large_image",
    title: "Taskrypt — Escrow-backed work",
    description: "Fund clear outcomes and release payment on proof.",
    images: ["/og.png"]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#050812" }
  ]
};

const themeBootScript = `(()=>{try{var t=localStorage.getItem("taskrypt-theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${spaceMono.variable}`}
      data-scroll-behavior="smooth"
      data-theme="dark"
      suppressHydrationWarning
    >
      <body>
        <Script id="taskrypt-theme-boot" strategy="beforeInteractive">
          {themeBootScript}
        </Script>
        <Providers>
          <span id="page-top-marker" className="pointer-events-none absolute inset-x-0 top-0 h-px" aria-hidden="true" />
          <Suspense fallback={null}>
            <RouteProgress />
          </Suspense>
          <ScrollReveal />
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
