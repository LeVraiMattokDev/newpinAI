import { dollars, tokenCost } from "@/lib/money";

/** Real API prices, in micro-dollars per 1M tokens. */
export const MODELS = {
  glm: { id: "glm", name: "GLM 5.3 Flash", inPrice: dollars(0.15), outPrice: dollars(0.5) },
  deepseek: { id: "deepseek", name: "DeepSeek V4.1 Flash", inPrice: dollars(0.3), outPrice: dollars(1.2) },
} as const;

export type DemoModelId = keyof typeof MODELS;

export const ALLOWANCE = dollars(20);

/** Displayed token counts of the sample turn. Cost is computed from these. */
export const DEMO_TURN: Record<DemoModelId, { tokensIn: number; tokensOut: number }> = {
  glm: { tokensIn: 212_408, tokensOut: 1_184 },
  deepseek: { tokensIn: 212_408, tokensOut: 1_302 },
};

export function demoCost(id: DemoModelId): number {
  const m = MODELS[id];
  const t = DEMO_TURN[id];
  return tokenCost(t.tokensIn, m.inPrice) + tokenCost(t.tokensOut, m.outPrice);
}

/**
 * Exact dollars: two decimals when the amount is a whole number of cents ($20.00, $3.10),
 * four decimals otherwise ($19.9675), so sub-cent turn costs are never rounded away.
 */
export const usd4 = (micros: number) => "$" + (micros / 1_000_000).toFixed(micros % 10_000 === 0 ? 2 : 4);

/** Example weeks for the section-2 credit rule. Every figure is computed from MODELS. */
export type WeekPreset = { id: string; model: DemoModelId; turns: number; tokensIn: number; tokensOut: number };
export const WEEK_PRESETS: WeekPreset[] = [
  { id: "glm-long", model: "glm", turns: 100, tokensIn: 200_000, tokensOut: 2_000 },
  { id: "ds-long", model: "deepseek", turns: 100, tokensIn: 200_000, tokensOut: 2_000 },
  { id: "ds-reasoning", model: "deepseek", turns: 1_000, tokensIn: 20_000, tokensOut: 3_000 },
  { id: "glm-chat", model: "glm", turns: 5_000, tokensIn: 20_000, tokensOut: 1_000 },
];

/** Per-turn input cost, output cost and the week's total, all in µ$. */
export function presetCost(p: WeekPreset) {
  const m = MODELS[p.model];
  const inCost = tokenCost(p.tokensIn, m.inPrice);
  const outCost = tokenCost(p.tokensOut, m.outPrice);
  return { inCost, outCost, perTurn: inCost + outCost, total: (inCost + outCost) * p.turns };
}
export const nf = (n: number) => new Intl.NumberFormat("en-US").format(n);
