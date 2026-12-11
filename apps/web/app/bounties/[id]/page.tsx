import type { Metadata } from "next";
import { BountyDetailClient } from "@/components/BountyDetailClient";
import { mockBounties } from "@/lib/mockBounties";
import { readInlineMetadata } from "@/lib/bounty-metadata";
import { notFound } from "next/navigation";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  // Only preview tasks carry inline metadata readable on the server; on-chain
  // tasks resolve their title client-side, so fall back to a stable label
  // rather than leaving the tab and share card blank.
  const bounty = mockBounties.find((item) => item.id === Number(id));
  const metadata = readInlineMetadata(bounty?.metadataURI);
  const title = metadata?.title?.trim() || `Task #${id}`;
  const description =
    metadata?.description?.trim() ?? "Review this escrow-backed task on Taskrypt.";

  return {
    title,
    description,
    openGraph: { title, description, type: "article", images: [{ url: "/og.png", width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] }
  };
}

export default async function BountyDetailPage({params}:PageProps) {
  const {id}=await params;
  if(!/^\d+$/.test(id))notFound();
  return <BountyDetailClient />;
}
