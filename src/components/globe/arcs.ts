import type { Feature, FeatureCollection, LineString } from "geojson";

type LngLat = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * Points along the great circle from `from` to `to` (the shortest path on the
 * globe), as [lng, lat]. Longitudes are unwrapped (may leave ±180), so a line
 * crossing the antimeridian stays one continuous stroke in the flat map too.
 */
export function greatCircle(from: LngLat, to: LngLat, segments = 48): LngLat[] {
  const [l1, p1] = [rad(from[0]), rad(from[1])];
  const [l2, p2] = [rad(to[0]), rad(to[1])];
  const d =
    2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (d < 1e-9) return [from, to];
  const points: LngLat[] = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const a = Math.sin((1 - f) * d) / Math.sin(d);
    const b = Math.sin(f * d) / Math.sin(d);
    const x = a * Math.cos(p1) * Math.cos(l1) + b * Math.cos(p2) * Math.cos(l2);
    const y = a * Math.cos(p1) * Math.sin(l1) + b * Math.cos(p2) * Math.sin(l2);
    const z = a * Math.sin(p1) + b * Math.sin(p2);
    let lng = deg(Math.atan2(y, x));
    const prev = points[points.length - 1];
    if (prev) while (lng - prev[0] > 180) lng -= 360;
    if (prev) while (prev[0] - lng > 180) lng += 360;
    points.push([lng, deg(Math.atan2(z, Math.sqrt(x * x + y * y)))]);
  }
  return points;
}

export type Arc = { from: LngLat; to: LngLat; paperCount: number; label: string };

/** Arcs as GeoJSON lines; `weight` is 0..1 on a log scale of the paper count, for width/opacity. */
export function arcsToGeoJson(arcs: Arc[]): FeatureCollection<LineString> {
  const max = Math.log1p(arcs.reduce((m, a) => Math.max(m, a.paperCount), 0)) || 1;
  return {
    type: "FeatureCollection",
    features: arcs.map(
      (a): Feature<LineString> => ({
        type: "Feature",
        geometry: { type: "LineString", coordinates: greatCircle(a.from, a.to) },
        properties: { paperCount: a.paperCount, label: a.label, weight: Math.log1p(a.paperCount) / max },
      }),
    ),
  };
}
