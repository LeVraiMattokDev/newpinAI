/** Plain question list. Answers are always visible; no accordions. */
export function FaqList({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <dl className="max-w-[68ch] divide-y divide-line border-y border-line">
      {items.map(({ q, a }) => (
        <div key={q} className="py-5">
          <dt className="type-h3">{q}</dt>
          <dd className="mt-2 text-fg-2">{a}</dd>
        </div>
      ))}
    </dl>
  );
}
