import { formatMicros } from "@/lib/money";

export type DailyPoint = { day: string; cost: number; requests: number };

const DAY = 86_400_000;
const H = 120; // plot height in px
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const label = (day: string) => dayFmt.format(new Date(`${day}T00:00:00Z`));

/**
 * 28 days of spend as solid bars: older days in fg-2, the current credit week in the
 * accent. Direct labels (peak, first and last day), no legend. A table sits behind a
 * disclosure for screen readers and for exact values. Days are UTC calendar days.
 */
export function DailyChart({ daily, weekStart, now }: { daily: DailyPoint[]; weekStart: string; now: number }) {
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const today = new Date(now);
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Array.from({ length: 28 }, (_, i) => {
    const t = startOfToday - (27 - i) * DAY;
    const key = new Date(t).toISOString().slice(0, 10);
    const row = byDay.get(key);
    return { key, cost: row?.cost ?? 0, requests: row?.requests ?? 0, inWeek: t + DAY > new Date(weekStart).getTime() };
  });
  const total = days.reduce((a, d) => a + d.cost, 0);
  const peak = days.reduce((a, d) => (d.cost > a.cost ? d : a), days[0]!);
  const max = Math.max(peak.cost, 1);
  const slot = 100 / days.length;
  const summary = total > 0 ? `Spend per day over the last 28 days, ${formatMicros(total)} in total. Highest day ${label(peak.key)}, ${formatMicros(peak.cost)}.` : "No spend in the last 28 days.";

  const activeDays = days.filter((d) => d.cost > 0 || d.requests > 0);

  // Under a week of data a 28-bar chart is mostly empty axis: show the days that have data instead.
  if (activeDays.length < 7) {
    if (!activeDays.length) return <p className="text-sm text-fg-2">No spend in the last 28 days.</p>;
    return (
      <div>
        <div className="max-w-[560px] border-t border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Spend per day, days with activity in the last 28 days</caption>
            <thead className="text-[13px] text-fg-3">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">Day (UTC)</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Requests</th>
                <th scope="col" className="py-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {[...activeDays].reverse().map((d) => (
                <tr key={d.key} className="border-t border-line">
                  <th scope="row" className="py-2 pr-4 font-mono text-[13px] font-normal text-fg-2">{d.key}</th>
                  <td className="py-2 pr-4 text-right font-mono text-[13px]">{d.requests}</td>
                  <td className="py-2 text-right font-mono text-[13px]">{formatMicros(d.cost, { precise: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] text-fg-3">A chart appears once there are 7 days of activity. Days are UTC calendar days.</p>
      </div>
    );
  }

  return (
    <div>
      {peak.cost > 0 ? (
        <p aria-hidden className="mb-2 font-mono text-[12px] text-fg-3">
          Peak day {label(peak.key)} · {formatMicros(peak.cost, { precise: true })} · 28 days {formatMicros(total, { precise: true })}
        </p>
      ) : (
        <p className="mb-2 font-mono text-[12px] text-fg-3">No spend in the last 28 days.</p>
      )}
      <div style={{ height: H + 24 }}>
        <svg role="img" aria-label={summary} width="100%" height={H + 24} className="block overflow-visible">
          <line x1="0" x2="100%" y1={H + 0.5} y2={H + 0.5} className="stroke-line-strong" strokeWidth="1" />
          <line x1="0" x2="100%" y1="0.5" y2="0.5" className="stroke-line" strokeWidth="1" strokeDasharray="2 3" />
          {days.map((d, i) => {
            const h = d.cost > 0 ? Math.max(2, Math.round((d.cost / max) * (H - 4))) : 0;
            return (
              <rect key={d.key} x={`${i * slot + slot * 0.12}%`} width={`${slot * 0.76}%`} y={H - h} height={h} className={d.inWeek ? "fill-accent" : "fill-fg-2"}>
                <title>{`${label(d.key)}: ${formatMicros(d.cost, { precise: true })}, ${d.requests} request${d.requests === 1 ? "" : "s"}`}</title>
              </rect>
            );
          })}
          <text x="0" y={H + 16} className="fill-fg-3 font-mono" fontSize="11">
            {label(days[0]!.key)}
          </text>
          <text x="100%" y={H + 16} textAnchor="end" className="fill-fg-3 font-mono" fontSize="11">
            {label(days[27]!.key)}
          </text>
        </svg>
      </div>
      <p className="mt-3 text-[13px] text-fg-3">
        <span aria-hidden className="mr-1.5 inline-block size-2 bg-accent align-baseline" />
        This week
        <span aria-hidden className="mr-1.5 ml-4 inline-block size-2 bg-fg-2 align-baseline" />
        Earlier. Days are UTC calendar days.
      </p>
      <details className="group mt-4">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-[2px] text-[13px] font-medium text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">
          <span aria-hidden className="font-mono text-fg-3 group-open:hidden">+</span>
          <span aria-hidden className="hidden font-mono text-fg-3 group-open:inline">-</span>
          View as table
        </summary>
        <div className="mt-3 max-h-80 overflow-auto border-t border-line">
          <table className="w-full min-w-[280px] text-left text-sm">
            <caption className="sr-only">Spend per day, last 28 days</caption>
            <thead className="sticky top-0 bg-bg text-[13px] text-fg-3">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">Day (UTC)</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Requests</th>
                <th scope="col" className="py-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.key} className="border-t border-line">
                  <th scope="row" className="py-1.5 pr-4 font-mono text-[13px] font-normal text-fg-2">{d.key}</th>
                  <td className="py-1.5 pr-4 text-right font-mono text-[13px]">{d.requests}</td>
                  <td className="py-1.5 text-right font-mono text-[13px]">{formatMicros(d.cost, { precise: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
