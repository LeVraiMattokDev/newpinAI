import { formatMicros } from "@/lib/money";
import type { Dictionary } from "@/i18n";
import { MODELS } from "./data";
import { StackedSpecs } from "./stacked-specs";

export function ModelTable({ copy }: { copy: Dictionary["marketing"] }) {
  const m = copy.models;
  const cols = [
    { ...MODELS.glm, by: m.glm.by, covers: m.glm.covers },
    { ...MODELS.deepseek, by: m.deepseek.by, covers: m.deepseek.covers },
  ];
  // `mono` marks machine-counted values (tokens, dollars); names and modes stay in the UI face.
  const rows: { label: string; mono: boolean; get: (c: (typeof cols)[number]) => string }[] = [
    { label: m.rows.by, mono: false, get: (c) => c.by },
    { label: m.rows.host, mono: false, get: () => m.values.host },
    { label: m.rows.context, mono: true, get: () => m.values.context },
    { label: m.rows.reasoning, mono: false, get: () => m.values.reasoning },
    { label: m.rows.input, mono: true, get: (c) => formatMicros(c.inPrice) },
    { label: m.rows.output, mono: true, get: (c) => formatMicros(c.outPrice) },
    { label: m.rows.covers, mono: true, get: (c) => c.covers },
  ];
  return (
    <>
      <div className="hidden sm:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{m.tableCaption}</caption>
          <thead>
            <tr className="border-y border-line-strong">
              <th scope="col" className="w-[34%] py-3 pr-4 text-sm font-medium text-fg-3">
                <span className="sr-only">{m.rows.model}</span>
              </th>
              {cols.map((c) => (
                <th key={c.id} scope="col" className="w-[33%] py-3 pr-4 text-[15px] font-semibold whitespace-nowrap">
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-line transition-colors duration-[90ms] hover:bg-surface-2/60">
                <th scope="row" className="py-3 pr-4 align-top text-sm font-normal text-fg-2">
                  {r.label}
                </th>
                {cols.map((c) => (
                  <td key={c.id} className={r.mono ? "py-3 pr-4 align-top font-mono text-[13px] whitespace-nowrap" : "py-3 pr-4 align-top text-sm whitespace-nowrap"}>
                    {r.get(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sm:hidden">
        <StackedSpecs
          models={cols.map((c) => ({
            id: c.id,
            name: c.name,
            rows: rows.map((r) => ({ label: r.label, value: r.get(c), mono: r.mono })),
          }))}
        />
      </div>
    </>
  );
}
