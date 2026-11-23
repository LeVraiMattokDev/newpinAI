import { cn } from "@/lib/cn";

/**
 * The PinAI mark: the lowercase i is the pin — an accent head above a stem that
 * drops below the baseline.
 */
export function LogoMark({ className, title = "PinAI" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} role="img" aria-label={title}>
      <circle cx="12" cy="6.5" r="4" className="fill-accent" />
      <rect x="11" y="11.5" width="2" height="11" className="fill-fg" />
    </svg>
  );
}

/** Wordmark. Text-based so it inherits font rendering; the i-dot is the pin head. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex items-baseline text-[22px] leading-none font-bold tracking-[-0.02em] text-fg select-none", className)}
      style={{ fontStretch: "85%" }}
      aria-label="PinAI"
      role="img"
    >
      <span aria-hidden>P</span>
      <span aria-hidden className="relative inline-block">
        {/* dotless i with a pin head */}
        <span>ı</span>
        <span className="absolute left-1/2 top-[-0.06em] size-[0.26em] -translate-x-1/2 rounded-full bg-accent" />
        <span className="absolute left-1/2 top-[0.92em] h-[0.16em] w-[0.105em] -translate-x-1/2 bg-fg" />
      </span>
      <span aria-hidden>nAI</span>
    </span>
  );
}
