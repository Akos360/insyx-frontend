import { describe, expect, it } from "vitest";
import { toArcData } from "./arcs";

describe("toArcData", () => {
  it("weights arcs 0..1 on a log scale, strongest = 1, and numbers them", () => {
    const data = toArcData([
      { from: [0, 0], to: [1, 1], paperCount: 100, label: "a" },
      { from: [0, 0], to: [2, 2], paperCount: 1, label: "b" },
    ]);
    expect(data.map((d) => d.index)).toEqual([0, 1]);
    expect(data[0].weight).toBe(1);
    expect(data[1].weight).toBeGreaterThan(0);
    expect(data[1].weight).toBeLessThan(0.2);
  });
});
