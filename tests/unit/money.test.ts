import { describe, expect, it } from "vitest";
import { dollars, formatMicros, tokenCost } from "@/lib/money";

describe("money", () => {
  it("computes token cost in micro-dollars, rounding up", () => {
    expect(tokenCost(1_000_000, 300_000)).toBe(300_000);
    expect(tokenCost(1, 300_000)).toBe(1); // 0.3 µ$ rounds up to 1
    expect(tokenCost(0, 300_000)).toBe(0);
    expect(tokenCost(8192, 1_200_000)).toBe(9831);
  });
  it("formats", () => {
    expect(formatMicros(20_000_000)).toBe("$20.00");
    expect(formatMicros(3_260, { precise: true })).toBe("$0.0033");
    expect(dollars(0.3)).toBe(300_000);
    expect(formatMicros(40, { precise: true })).toBe("< $0.0001");
    expect(formatMicros(4_000)).toBe("< $0.01");
  });
});
