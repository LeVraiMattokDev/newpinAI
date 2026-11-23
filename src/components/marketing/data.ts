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

/** Dollars with four decimals, for sub-cent turn costs. */
export const usd4 = (micros: number) => "$" + (micros / 1_000_000).toFixed(4);
export const nf = (n: number) => new Intl.NumberFormat("en-US").format(n);
