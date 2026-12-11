import Link from "next/link";
import { ArrowRight, UsersRound } from "lucide-react";
import { CategoryGrid } from "@/components/CategoryGrid";
import { TaskryptHero } from "@/components/TaskryptHero";
import { TestimonialsSection } from "@/components/blocks/testimonials-with-marquee";
import { SiteFooter } from "@/components/SiteFooter";
import { mockBounties, type MockBounty } from "@/lib/mockBounties";
import { formatReward } from "@/lib/format";


const testimonials = [
  { author: { name: "Product team", handle: "Task poster", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80" }, text: "A funded brief makes the conversation simpler: builders know the reward is real, and we can review delivery against one clear scope." },
  { author: { name: "Independent builder", handle: "Independent builder", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80" }, text: "I can compare the deadline, reward, and expected proof before I claim anything. There is much less ambiguity once work begins." },
  { author: { name: "Security reviewer", handle: "Independent arbiter", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80" }, text: "The public lifecycle gives both sides the same record. If a dispute happens, the evidence is attached to the work instead of buried in chat." }
];

export default function Home() {
  return <main className="reference-overview min-h-screen bg-paper text-ink">
    <TaskryptHero />
    <section className="overview-section overview-categories">
      <div className="overview-heading-row"><h2>Start with the work you know.</h2></div>
      <CategoryGrid />
    </section>
    <section className="overview-section overview-examples">
      <div className="overview-heading-row"><h2>Clear briefs.<br />Better outcomes.</h2></div>
      <div className="overview-example-layout"><FeaturedBrief bounty={mockBounties[4]} /><div className="overview-brief-list">{mockBounties.slice(0, 3).map((bounty, index) => <BriefRow bounty={bounty} applicants={[12,8,19][index]} level={["Intermediate","Advanced","Expert"][index]} key={bounty.id} />)}</div></div>
    </section>
    <TestimonialsSection className="reference-testimonials" title="A clearer agreement from brief to payout." testimonials={testimonials} />
    <SiteFooter />
  </main>;
}

function FeaturedBrief({ bounty }: { bounty: MockBounty }) { const meta = metadata(bounty); return <Link href={`/bounties/${bounty.id}`} className="overview-featured-brief"><span className="overview-featured-status">Open</span><div className="overview-featured-copy"><span className="overview-featured-category">{meta.category} · Intermediate</span><h3>{meta.title}</h3><p>{meta.description}</p><div className="overview-featured-metrics"><span><small>Example reward</small><strong className="font-mono">{formatReward(bounty.amount, bounty.token)}</strong></span><span><small>Interested builders</small><strong className="font-mono"><UsersRound size={17} aria-hidden="true" />14</strong></span></div></div></Link>; }
function BriefRow({ bounty, applicants, level }: { bounty: MockBounty; applicants: number; level: string }) { const meta = metadata(bounty); return <Link href={`/bounties/${bounty.id}`} className="overview-brief-row"><div className="overview-brief-content"><strong>{meta.title}</strong><span>{meta.category} · {level}</span><p className="font-mono">{formatReward(bounty.amount, bounty.token)} <em>{applicants} interested</em></p></div><ArrowRight size={16} aria-hidden="true" /></Link>; }
function metadata(bounty: MockBounty) { try { return JSON.parse(decodeURIComponent(bounty.metadataURI.split(",")[1])) as { title:string; category:string; description:string }; } catch { return { title:`Task #${bounty.id}`, category:"General", description:"A clearly scoped example task." }; } }
