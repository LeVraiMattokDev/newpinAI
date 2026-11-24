import { StatusText } from "@/components/ui/misc";
import type { Dictionary } from "@/i18n";

type Copy = Dictionary["marketing"];

/** Receipt-style itemisation of the single plan. Fills its column; the price leads. */
export function Receipt({ copy }: { copy: Copy }) {
  const l = copy.pricing.lines;
  const rows: { label: string; value: React.ReactNode; note?: string; mono?: boolean }[] = [
    { label: l.deepseek, value: l.included },
    { label: l.glm, value: l.included },
    { label: l.credit, value: l.creditValue, note: l.creditNote, mono: true },
    { label: l.harnesses, value: <StatusText tone="warn">{l.harnessesValue}</StatusText> },
    { label: l.payment, value: l.paymentValue },
  ];
  return (
    <div className="w-full border border-line bg-surface">
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-4 sm:px-6">
        <span className="text-base font-medium">{l.plan}</span>
        <span className="font-mono text-[22px] leading-none font-semibold text-fg">{l.planValue}</span>
      </div>
      <ul aria-label={copy.pricing.receiptLabel} className="px-4 py-2 sm:px-6">
        {rows.map((r) => (
          <li key={r.label} className="py-3 [&+&]:border-t [&+&]:border-dashed [&+&]:border-line-strong">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px]">{r.label}</span>
              <span aria-hidden className="mb-1 hidden min-w-4 flex-1 self-end border-b border-dotted border-line-strong sm:block" />
              <span className={r.mono ? "text-right font-mono text-[14px] text-fg" : "text-right text-[14px] text-fg-2"}>{r.value}</span>
            </div>
            {r.note ? <p className="mt-1 max-w-[44ch] text-[13px] text-fg-3">{r.note}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
