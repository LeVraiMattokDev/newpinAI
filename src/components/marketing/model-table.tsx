import { formatMicros } from "@/lib/money";
import type { Dictionary } from "@/i18n";
import { MODELS } from "./data";

export function ModelTable({ copy }: { copy: Dictionary["marketing"] }) {
  const m = copy.models;
  const cols = [
    { ...MODELS.glm, by: m.glm.by, covers: m.glm.covers },
    { ...MODELS.deepseek, by: m.deepseek.by, covers: m.deepseek.covers },
  ];
  const rows: [string, (c: (typeof cols)[number]) => string][] = [
    [m.rows.by, (c) => c.by],
    [m.rows.host, () => m.values.host],
    [m.rows.context, () => m.values.context],
    [m.rows.reasoning, () => m.values.reasoning],
    [m.rows.input, (c) => formatMicros(c.inPrice)],
    [m.rows.output, (c) => formatMicros(c.outPrice)],
    [m.rows.covers, (c) => c.covers],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[320px] border-collapse text-left">
        <caption className="sr-only">{m.tableCaption}</caption>
        <thead>
          <tr className="border-y border-line-strong">
            <th scope="col" className="w-[38%] py-3 pr-4 text-sm font-medium text-fg-3">
              <span className="sr-only">{m.rows.model}</span>
            </th>
            {cols.map((c) => (
              <th key={c.id} scope="col" className="py-3 pr-4 text-[15px] font-semibold">
                {c.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, get]) => (
            <tr key={label} className="border-b border-line">
              <th scope="row" className="py-3 pr-4 align-top text-sm font-normal text-fg-2">
                {label}
              </th>
              {cols.map((c) => (
                <td key={c.id} className="py-3 pr-4 align-top font-mono text-[13px]">
                  {get(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
