import { describe, expect, it } from "vitest";
import {
  annotate,
  clusterOffset,
  containsBounds,
  padBounds,
  toFootprintFC,
  toPointFC,
  visibility,
  visibleCount,
  type RankedInstitution,
} from "./institutionLayers";

const inst = (rank: number, lng: number, lat: number, workCount: number): RankedInstitution => ({
  type: "Feature",
  id: `I${rank}`,
  geometry: { type: "Point", coordinates: [lng, lat] },
  properties: { name: `Inst ${rank}`, workCount, authorCount: workCount, citationCount: 0, citationsPerWork: 0, rank, countryCode: "SK" },
});

const WORLD = { west: -180, south: -90, east: 180, north: 90 };

describe("visibility", () => {
  it("shows the biggest institutions fully and hides ones far past the zoom's window", () => {
    expect(visibility(0, 0)).toBe(1);
    expect(visibility(visibleCount(0) * 2, 0)).toBe(0);
  });

  it("fades an institution in gradually as the zoom grows", () => {
    const rank = 200;
    const steps = [2, 3, 4, 5, 6].map((z) => visibility(rank, z));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1]);
    expect(steps.some((v) => v > 0 && v < 1)).toBe(true);
  });
});

describe("annotate", () => {
  it("scales against the global maximum, so the biggest is 1 wherever you look", () => {
    const data = annotate([inst(0, 17, 48, 1000), inst(1, -74, 40, 10)]);
    expect(data.maxWorks).toBe(1000);
    expect(data.features[0].norms.worksNorm).toBe(1);
    expect(data.features[1].norms.worksNorm).toBeLessThan(1);
  });

  it("uses the rank as the numeric feature id and keeps the string id in properties", () => {
    const fc = toPointFC(annotate([inst(0, 17, 48, 5)]));
    expect(fc.features[0].id).toBe(0);
    expect(fc.features[0].properties?.id).toBe("I0");
  });
});

describe("toFootprintFC", () => {
  it("builds only institutions visible at the zoom and inside the bounds", () => {
    const data = annotate([inst(0, 17, 48, 100), inst(5000, 17.5, 48.5, 1), inst(1, -74, 40, 50)]);
    const europe = { west: 0, south: 30, east: 40, north: 60 };
    expect(toFootprintFC(data, 2, europe).features.map((f) => f.id)).toEqual([0]);
    expect(toFootprintFC(data, 2, WORLD).features.map((f) => f.id)).toEqual([0, 1]);
  });

  it("wraps bounds that run past ±180", () => {
    const data = annotate([inst(0, -179, 0, 100)]);
    expect(toFootprintFC(data, 2, { west: 170, south: -10, east: 190, north: 10 }).features).toHaveLength(1);
  });
});

describe("co-located institutions", () => {
  it("spreads institutions at the same coordinates apart instead of stacking them", () => {
    const data = annotate([inst(0, 14.42, 50.08, 100), inst(1, 14.42, 50.08, 50)]);
    const centers = toFootprintFC(data, 10, WORLD).features.map((f) => f.geometry.coordinates[0][0]);
    expect(centers[0]).not.toEqual(centers[1]);
  });
});

describe("clusterOffset", () => {
  it("puts the biggest in the middle and keeps every pair at least one spacing apart", () => {
    for (const shared of [2, 7, 16, 30]) {
      const pts = Array.from({ length: shared }, (_, i) => clusterOffset(i, shared));
      expect(pts[0]).toEqual([0, 0]);
      for (let i = 0; i < shared; i++)
        for (let j = i + 1; j < shared; j++)
          expect(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])).toBeGreaterThan(0.99);
      // Compact: 16 fit within 2 spacings of the middle.
      if (shared === 16) expect(Math.max(...pts.map(([x, y]) => Math.hypot(x, y)))).toBeLessThanOrEqual(2.0001);
    }
  });
});

describe("padBounds / containsBounds", () => {
  it("pads beyond the view and contains it", () => {
    const view = { west: 10, south: 40, east: 20, north: 50 };
    const padded = padBounds(view);
    expect(containsBounds(padded, view)).toBe(true);
    expect(containsBounds(view, padded)).toBe(false);
    expect(padded.north).toBeLessThanOrEqual(90);
  });
});
