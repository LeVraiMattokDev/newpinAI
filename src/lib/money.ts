/** Shared money helpers (safe for client and server). Amounts are integer micro-dollars. */
export const MICROS_PER_DOLLAR = 1_000_000;

export const dollars = (usd: number) => Math.round(usd * MICROS_PER_DOLLAR);

export function formatMicros(micros: number, opts: { precise?: boolean } = {}): string {
  const usd = micros / MICROS_PER_DOLLAR;
  const abs = Math.abs(usd);
  const digits = opts.precise ? (abs > 0 && abs < 0.01 ? 4 : 2) : 2;
  return (usd < 0 ? "-$" : "$") + abs.toFixed(digits);
}

/** Cost in µ$ for a token count at a price expressed in µ$ per 1M tokens. Rounds up. */
export function tokenCost(tokens: number, pricePerMillion: number): number {
  if (tokens <= 0) return 0;
  return Math.ceil((tokens * pricePerMillion) / 1_000_000);
}
