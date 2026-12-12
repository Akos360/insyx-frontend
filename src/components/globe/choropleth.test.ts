import { describe, expect, it } from "vitest";
import { choroplethColorExpr, mixHex } from "./choropleth";

describe("choropleth", () => {
  it("mixes hex colors linearly", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("gives the top country the darkest color and skips zero counts", () => {
    const expr = choroplethColorExpr(
      [
        { countryCode: "US", workCount: 1000 },
        { countryCode: "SK", workCount: 10 },
        { countryCode: "XX", workCount: 0 },
      ],
      "light",
    ) as unknown[];
    expect(expr.slice(0, 2)).toEqual(["match", ["get", "iso_a2"]]);
    expect(expr).toContain("US");
    expect(expr[expr.indexOf("US") + 1]).toBe("#115e59");
    expect(expr).not.toContain("XX");
    expect(expr[expr.length - 1]).toBe("rgba(0,0,0,0)");
  });

  it("returns transparent when there is no data", () => {
    expect(choroplethColorExpr([], "dark")).toBe("rgba(0,0,0,0)");
  });
});
