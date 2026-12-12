import { describe, expect, it } from "vitest";
import { arcsToGeoJson, greatCircle } from "./arcs";

describe("greatCircle", () => {
  it("starts and ends at the given points", () => {
    const pts = greatCircle([17.1, 48.15], [-74, 40.7]);
    expect(pts[0][0]).toBeCloseTo(17.1);
    expect(pts[0][1]).toBeCloseTo(48.15);
    expect(pts[pts.length - 1][0]).toBeCloseTo(-74);
    expect(pts[pts.length - 1][1]).toBeCloseTo(40.7);
  });

  it("bends toward the pole like a real flight path (Europe to New York)", () => {
    const pts = greatCircle([17.1, 48.15], [-74, 40.7]);
    expect(Math.max(...pts.map((p) => p[1]))).toBeGreaterThan(50);
  });

  it("stays continuous across the antimeridian", () => {
    const pts = greatCircle([139.7, 35.7], [-122.4, 37.8]); // Tokyo to San Francisco
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThan(20);
    expect(pts[pts.length - 1][0]).toBeCloseTo(-122.4 + 360);
  });
});

describe("arcsToGeoJson", () => {
  it("gives the strongest arc weight 1 on a log scale", () => {
    const fc = arcsToGeoJson([
      { from: [0, 0], to: [10, 10], paperCount: 100, label: "A" },
      { from: [0, 0], to: [20, 0], paperCount: 9, label: "B" },
    ]);
    expect(fc.features[0].properties?.weight).toBe(1);
    expect(fc.features[1].properties?.weight).toBeCloseTo(Math.log1p(9) / Math.log1p(100));
  });
});
