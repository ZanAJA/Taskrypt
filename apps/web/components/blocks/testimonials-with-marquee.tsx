import { cn } from "@/lib/utils";
import { TestimonialCard, type TestimonialAuthor } from "@/components/ui/testimonial-card";

interface TestimonialsSectionProps {
  title: string;
  testimonials: Array<{
    author: TestimonialAuthor;
    text: string;
    href?: string;
  }>;
  className?: string;
}

export function TestimonialsSection({ title, testimonials, className }: TestimonialsSectionProps) {
  return (
    <section className={cn("overflow-hidden bg-paper py-20 text-white md:py-28", className)}>
      <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-10 text-center md:gap-14">
        <div className="flex max-w-3xl flex-col items-center gap-4 px-5">
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.035em] md:text-5xl">{title}</h2>
        </div>

        <div className="relative flex w-full items-center overflow-hidden">
          <div className="group flex overflow-hidden px-2 [--duration:38s] [--gap:1rem] [gap:var(--gap)]">
            <div className="testimonial-marquee-track flex shrink-0 [gap:var(--gap)] group-hover:[animation-play-state:paused]">
              {[...Array(4)].flatMap((_, setIndex) =>
                testimonials.map((testimonial, index) => (
                  <TestimonialCard key={`${setIndex}-${index}`} {...testimonial} ariaHidden={setIndex > 0} />
                ))
              )}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/4 bg-gradient-to-r from-paper to-transparent sm:block" />
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/4 bg-gradient-to-l from-paper to-transparent sm:block" />
        </div>
      </div>
    </section>
  );
}
