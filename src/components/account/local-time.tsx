"use client";

const presets = {
  renewal: { weekday: "long", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" },
  row: { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" },
  date: { month: "short", day: "numeric", year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * Renders a timestamp in the viewer's locale and time zone. The server cannot know
 * either, so the first paint may differ from the client render; that is expected.
 */
export function LocalTime({ iso, preset = "row", className }: { iso: string; preset?: keyof typeof presets; className?: string }) {
  const d = new Date(iso);
  return (
    <time dateTime={iso} suppressHydrationWarning className={className}>
      {new Intl.DateTimeFormat(undefined, presets[preset]).format(d)}
    </time>
  );
}
