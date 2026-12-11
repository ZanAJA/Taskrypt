import { EditorialArtwork } from "@/components/EditorialArtwork";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BountyBrowser } from "@/components/BountyBrowser";
import { MarketPulse } from "@/components/MarketPulse";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceListings } from "@/components/WorkspaceListings";
import { IndexedMarketplace } from "@/components/IndexedMarketplace";
import type { Metadata } from "next";

export const metadata:Metadata={
  title:"Marketplace",
  description:"Browse funded tasks by skill, status, reward, and deadline."
};

export default async function BountiesIndexPage({ searchParams }: { searchParams: Promise<{ search?: string | string[] }> }) {
  const params = await searchParams;
  const search = Array.isArray(params.search) ? params.search[0] ?? "" : params.search ?? "";
  return (
    <main className="aurora-shell page-art-surface min-h-screen bg-paper pt-[68px] text-ink">
      <EditorialArtwork variant="horizon"/>

      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-6 pt-12 md:pt-16">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Task marketplace</p>
            <h2 className="anim-rise mt-3 max-w-2xl text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
              Find work with the funding already there.
            </h2>
          </div>
          <Link href="/new" className="aurora-button inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-lg px-4 text-sm font-semibold md:self-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Post a task
          </Link>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-4">
        <MarketPulse />
        {process.env.INDEXER_API_URL ? <IndexedMarketplace initialSearch={search} key={search}/> : <BountyBrowser initialSearch={search} key={search} />}
        <WorkspaceListings search={search}/>
      </section>
      <SiteFooter />
    </main>
  );
}
