import { EditorialArtwork } from "@/components/EditorialArtwork";
import { EscrowStateDiagram } from "@/components/EscrowStateDiagram";
import { NetworkTools } from "@/components/NetworkTools";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";
import type { Metadata } from "next";

export const metadata:Metadata={
  title:"Network activity",
  description:"Inspect Taskrypt events, transactions, and balances on Base Sepolia."
};

export default function ActivityPage() {
  return <><main className="work-shell page-art-surface"><span className="work-eyebrow">NETWORK ACTIVITY / BASE SEPOLIA</span><div className="work-heading"><div><h1>Every move, visible.</h1></div></div><EditorialArtwork variant="network"/>
    <Reveal className="work-panel">
      <span className="viz-eyebrow">What the events mean</span>
      <h2 className="mb-6 mt-2.5">Each event is one state transition.</h2>
      <EscrowStateDiagram />
    </Reveal>
    <NetworkTools/></main><SiteFooter/></>;
}
