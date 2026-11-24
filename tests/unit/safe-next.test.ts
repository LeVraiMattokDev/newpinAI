import { describe, expect, it } from "vitest";
import { safeNext } from "@/components/auth/api";

describe("safeNext", () => {
  it("keeps same-site relative paths", () => {
    expect(safeNext("/account/usage?x=1#a")).toBe("/account/usage?x=1#a");
  });
  it("rejects open-redirect tricks", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/%09/evil.com".replace("%09", "\t"), "https://evil.com", "javascript:alert(1)", "/\n/evil.com", ""]) {
      expect(safeNext(bad), JSON.stringify(bad)).toBe("/chat");
    }
  });
});
