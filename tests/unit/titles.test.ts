import { describe, expect, it } from "vitest";
import { heuristicTitle } from "@/server/chat/titles";

describe("heuristicTitle", () => {
  it("uses the first words, stripped of markdown", () => {
    expect(heuristicTitle("**how** do I sort a list in python quickly please")).toBe("How do I sort a list in");
    expect(heuristicTitle("```js\nconst a = 1\n```")).toBe("New conversation");
  });
});
