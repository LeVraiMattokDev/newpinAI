/** Shared money helpers (safe for client and server). Amounts are integer micro-dollars. */
export const MICROS_PER_DOLLAR = 1_000_000;

export const dollars = (usd: number) => Math.round(usd * MICROS_PER_DOLLAR);

/**
 * Format micro-dollars. `precise` shows 4 decimals for sub-cent amounts. A
 * non-zero amount is never displayed as zero ("< $0.0001" / "< $0.01").
 */
export function formatMicros(micros: number, opts: { precise?: boolean } = {}): string {
  const usd = micros / MICROS_PER_DOLLAR;
  const abs = Math.abs(usd);
  const sign = usd < 0 ? "-" : "";
  if (micros !== 0 && abs < 0.0001) return `< ${sign}$0.0001`;
  if (abs > 0 && abs < 0.01) return opts.precise ? `${sign}$${abs.toFixed(4)}` : `< ${sign}$0.01`;
  return `${sign}$${abs.toFixed(2)}`;
}

/** Percentage that never rounds a non-zero share down to "0.0%". */
export function formatShare(part: number, whole: number): string {
  if (!whole || part <= 0) return "0%";
  const pct = (part / whole) * 100;
  if (pct < 0.1) return "< 0.1%";
  return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;
}

/** Cost in µ$ for a token count at a price expressed in µ$ per 1M tokens. Rounds up. */
export function tokenCost(tokens: number, pricePerMillion: number): number {
  if (tokens <= 0) return 0;
  return Math.ceil((tokens * pricePerMillion) / 1_000_000);
}
