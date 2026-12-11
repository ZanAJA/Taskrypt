import { AuroraBackground } from "@/components/AuroraBackground";
import { EscrowStateDiagram } from "@/components/EscrowStateDiagram";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";
import type { Metadata } from "next";

export const metadata:Metadata={
  title:"How it works",
  description:"Follow the Taskrypt workflow from funded brief to verified delivery and payout."
};

const sections = [
  {
    title: "Post a funded task",
    body: "The poster locks the reward in escrow. The contract holds it until both parties agree the work is done — or until the deadlines say otherwise."
  },
  {
    title: "A builder claims or applies",
    body: "For open tasks any builder can claim. For invite-only ones, builders apply with a portfolio and short pitch; the poster picks one."
  },
  {
    title: "Submission enters review",
    body: "Once work is submitted, the poster reviews it. Approve to release the escrow, or raise a dispute before the review window closes."
  },
  {
    title: "Dispute → arbitrator",
    body: "If the parties disagree, the arbitrator resolves it. If the review window expires with no action, the builder can force-claim the payout."
  }
];

export default function DocsPage() {
  return (
    <main className="aurora-shell min-h-screen bg-paper pt-[68px] text-ink">
      <AuroraBackground />
      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-16 pt-12 md:pt-16">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-3 max-w-3xl text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
          Clear rules from funding to payout.
        </h2>

        <Reveal className="surface-card mt-10 rounded-2xl p-5 md:p-7">
          <p className="viz-eyebrow">Contract state machine</p>
          <h3 className="mb-6 mt-2.5 text-xl font-semibold tracking-[-0.035em] text-white">
            Every transition, and who can trigger it.
          </h3>
          <EscrowStateDiagram />
        </Reveal>

        <ol className="guide-journey mt-8">
          {sections.map((s, index) => {
            return (
              <Reveal
                as="li"
                key={s.title}
                className="guide-stage"
                delay={index * 70}
              >
                <div className="flex items-center gap-3">
                  <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-mint">
                    Step 0{index + 1}
                  </p>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ash">{s.body}</p>
              </Reveal>
            );
          })}
        </ol>
      </section>
      <SiteFooter />
    </main>
  );
}
