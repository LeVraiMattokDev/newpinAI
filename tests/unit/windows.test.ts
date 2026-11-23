import { describe, expect, it } from "vitest";
import { addPeriod, rollWindow } from "@/server/billing/credits";

describe("credit windows", () => {
  const start = new Date("2026-11-02T10:00:00Z");
  const end = addPeriod(start, "weekly");

  it("does not roll inside the window", () => {
    expect(rollWindow(start, end, "weekly", new Date("2026-11-08T09:59:59Z"))).toBeNull();
  });
  it("rolls to the window containing now, keeping the anchor", () => {
    const r = rollWindow(start, end, "weekly", new Date("2026-11-24T12:00:00Z"))!;
    expect(r.periodStart.toISOString()).toBe("2026-11-23T10:00:00.000Z");
    expect(r.periodEnd.toISOString()).toBe("2026-11-30T10:00:00.000Z");
  });
  it("supports monthly windows", () => {
    const m = addPeriod(new Date("2026-01-31T00:00:00Z"), "monthly");
    expect(m.getUTCMonth()).toBe(2); // JS month overflow → March
    const r = rollWindow(new Date("2026-10-01T00:00:00Z"), new Date("2026-11-01T00:00:00Z"), "monthly", new Date("2026-11-24T00:00:00Z"))!;
    expect(r.periodStart.toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });
});
