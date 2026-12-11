import { Card, CardContent } from "@/components/ui/card";

const lifecycle = ["Funded", "Claimed", "Delivered", "Paid"];
const proofRows = ["Scope hash", "Submission hash", "Release tx"];

export function Features() {
  return (
    <section id="features" className="relative z-10 px-5 py-20 md:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="eyebrow">Built for accountable delivery</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-white md:text-4xl">
            Trust is part of the workflow.
          </h2>
          <p className="mt-4 text-sm leading-6 text-ash md:text-base">
            Every important promise becomes visible state—from the first deposit to the final payout.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-6 gap-3">
          <Card className="feature-card col-span-full flex min-h-72 overflow-hidden lg:col-span-2">
            <CardContent className="m-auto w-full p-6 text-center">
              <div className="relative mx-auto flex h-28 max-w-60 items-center justify-center">
                <span className="feature-orbit" aria-hidden="true" />
                <span className="font-mono text-5xl font-semibold tracking-[-0.06em] text-white">100%</span>
              </div>
              <h3 className="mt-5 text-xl font-semibold">Funded first</h3>
              <p className="mx-auto mt-2 max-w-64 text-sm leading-6 text-ash">
                The full reward is locked before a hunter starts work.
              </p>
            </CardContent>
          </Card>

          <Card className="feature-card col-span-full min-h-72 overflow-hidden sm:col-span-3 lg:col-span-2">
            <CardContent className="flex h-full flex-col p-6">
              <div className="feature-proof-mark mx-auto mt-2" aria-hidden="true">
                <span>#A9F2</span>
              </div>
              <div className="mt-auto pt-8 text-center">
                <h3 className="text-xl font-semibold">Verifiable proof</h3>
                <p className="mt-2 text-sm leading-6 text-ash">
                  Scope and delivery fingerprints stay attached to the bounty.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="feature-card col-span-full min-h-72 overflow-hidden sm:col-span-3 lg:col-span-2">
            <CardContent className="flex h-full flex-col p-6">
              <div className="feature-signal mt-4" aria-hidden="true">
                {[35, 52, 44, 76, 61, 92, 70, 100, 82, 116, 98, 128].map((height, index) => (
                  <span key={height + index} style={{ height }} />
                ))}
              </div>
              <div className="mt-auto pt-8 text-center">
                <h3 className="text-xl font-semibold">Clear momentum</h3>
                <p className="mt-2 text-sm leading-6 text-ash">
                  Deadlines and state changes keep work moving without guesswork.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="feature-card col-span-full min-h-80 overflow-hidden lg:col-span-3">
            <CardContent className="grid h-full gap-8 p-6 sm:grid-cols-[0.85fr_1.15fr] sm:items-end">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-mint">Escrow state</p>
                <h3 className="mt-4 text-xl font-semibold">One visible lifecycle</h3>
                <p className="mt-2 text-sm leading-6 text-ash">
                  Both sides know exactly what can happen next and when funds can move.
                </p>
              </div>
              <ol className="space-y-3">
                {lifecycle.map((step, index) => (
                  <li className="flex items-center gap-3" key={step}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-mint/25 bg-mint/[0.08] font-mono text-[0.65rem] text-mint">
                      0{index + 1}
                    </span>
                    <span className="h-px flex-1 bg-gradient-to-r from-mint/45 to-white/[0.04]" />
                    <span className="w-20 text-right text-sm font-medium text-white">{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card className="feature-card col-span-full min-h-80 overflow-hidden lg:col-span-3">
            <CardContent className="grid h-full gap-8 p-6 sm:grid-cols-[0.9fr_1.1fr] sm:items-end">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-blue">Public record</p>
                <h3 className="mt-4 text-xl font-semibold">Proof that travels</h3>
                <p className="mt-2 text-sm leading-6 text-ash">
                  Review the important receipts without relying on a private dashboard.
                </p>
              </div>
              <div className="relative space-y-5 pl-6 before:absolute before:bottom-3 before:left-2 before:top-3 before:w-px before:bg-gradient-to-b before:from-blue/70 before:to-mint/20">
                {proofRows.map((row, index) => (
                  <div className="relative rounded-xl border border-white/[0.08] bg-black/20 px-4 py-3" key={row}>
                    <span className="absolute -left-[1.2rem] top-1/2 size-2 -translate-y-1/2 rounded-full bg-blue shadow-[0_0_14px_rgba(103,184,255,0.7)]" />
                    <p className="text-xs text-ash">{row}</p>
                    <p className="mt-1 font-mono text-xs text-white/85">0x{["91a7…e42c", "c81d…7f30", "2b44…aa18"][index]}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
