import { AuroraBackground } from "./AuroraBackground";
import { Reveal } from "./Reveal";
import { SiteFooter } from "./SiteFooter";

export function InfoPage({
  eyebrow,
  title,
  intro: _intro,
  sections
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  sections: { title: string; body: string }[];
}) {
  return (
    <main className="aurora-shell min-h-screen bg-paper pt-[68px] text-ink">
      <AuroraBackground />
      <section className="relative z-10 mx-auto max-w-4xl px-5 pb-16 pt-12 md:pt-16">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-.035em] text-white md:text-5xl">
          {title}
        </h1>

        <nav className="info-contents" aria-label="On this page">
          <p className="viz-block-label">On this page</p>
          <ol>
            {sections.map((section, index) => (
              <li key={section.title}>
                <a href={`#${slug(section.title)}`}>
                  <span className="font-mono">{String(index + 1).padStart(2, "0")}</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 grid gap-4">
          {sections.map((section, index) => (
            <Reveal
              as="article"
              className="work-panel info-section"
              key={section.title}
              delay={index * 60}
            >
              <span className="info-section-index font-mono" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 id={slug(section.title)}>{section.title}</h2>
              <p className="whitespace-pre-wrap">{section.body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
