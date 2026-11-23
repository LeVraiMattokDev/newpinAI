import { cn } from "@/lib/cn";

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[2px] border border-line px-1 font-mono text-[11px] text-fg-2",
        className,
      )}
      {...props}
    />
  );
}

type Tone = "neutral" | "success" | "warn" | "danger" | "accent";
const tones: Record<Tone, string> = {
  neutral: "text-fg-2 [--dot:var(--fg-3)]",
  success: "text-success [--dot:var(--success)]",
  warn: "text-warn [--dot:var(--warn)]",
  danger: "text-danger [--dot:var(--danger)]",
  accent: "text-accent [--dot:var(--accent)]",
};

/** A state is a word with a 6px square dot — never a pastel pill. */
export function StatusText({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", tones[tone], className)}>
      <span aria-hidden className="size-1.5 shrink-0 bg-[var(--dot)]" />
      {children}
    </span>
  );
}

/** Static placeholder block (no shimmer, by design). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("bg-surface-2", className)} />;
}

/** Hairline-separated key/value row used across account and admin. */
export function Figure({ label, value, note, className }: { label: string; value: React.ReactNode; note?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-t border-line py-3", className)}>
      <span className="text-sm text-fg-2">{label}</span>
      <span className="text-right">
        <span className="font-mono text-sm text-fg">{value}</span>
        {note ? <span className="block text-xs text-fg-3">{note}</span> : null}
      </span>
    </div>
  );
}
