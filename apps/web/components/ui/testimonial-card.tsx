import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export interface TestimonialAuthor {
  name: string;
  handle: string;
  avatar: string;
}

export interface TestimonialCardProps {
  author: TestimonialAuthor;
  text: string;
  href?: string;
  className?: string;
  ariaHidden?: boolean;
}

export function TestimonialCard({ author, text, href, className, ariaHidden = false }: TestimonialCardProps) {
  const Card = href ? "a" : "div";
  const initials = author.name.split(" ").map((part) => part[0]).join("").slice(0, 2);

  return (
    <Card
      {...(href ? { href, tabIndex: ariaHidden ? -1 : undefined } : {})}
      aria-hidden={ariaHidden || undefined}
      inert={ariaHidden || undefined}
      className={cn(
        "testimonial-card premium-surface flex w-[19rem] shrink-0 flex-col rounded-2xl border border-white/[0.09] bg-[#0a101d] p-5 text-left shadow-[0_18px_60px_rgba(0,0,0,0.2)] sm:w-[21rem] sm:p-6",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <Avatar className="size-11 border border-white/10">
          <AvatarImage src={author.avatar} alt={author.name} />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div>
          <h3 className="text-sm font-semibold leading-none text-white">{author.name}</h3>
          <p className="mt-1 text-xs text-mint">{author.handle}</p>
        </div>
      </div>
      <p className="mt-5 text-sm leading-6 text-ash">{text}</p>
    </Card>
  );
}
