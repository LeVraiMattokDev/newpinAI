/** Mobile form of a model-by-attribute table: one block per model, hairline rows, no horizontal scroll. */
export function StackedSpecs({
  models,
}: {
  models: { id: string; name: string; rows: { label: string; value: string; mono?: boolean }[] }[];
}) {
  return (
    <div className="space-y-8">
      {models.map((m) => (
        <section key={m.id} aria-label={m.name}>
          <h3 className="border-y border-line-strong py-3 text-[15px] font-semibold">{m.name}</h3>
          <dl>
            {m.rows.map((r) => (
              <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
                <dt className="text-sm text-fg-2">{r.label}</dt>
                <dd className={r.mono ? "text-right font-mono text-[13px]" : "text-right text-sm"}>{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
