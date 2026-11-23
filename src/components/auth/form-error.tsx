import { cn } from "@/lib/cn";

/** Form-level error, announced to assistive tech. Left rule in danger, no box. */
export function FormError({ message, className }: { message?: string | null; className?: string }) {
  return (
    <div role="alert" aria-live="assertive" className={cn(message ? "border-l-2 border-danger pl-3 text-sm text-danger" : "sr-only", className)}>
      {message ?? ""}
    </div>
  );
}
