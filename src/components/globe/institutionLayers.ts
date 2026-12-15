import type * as maplibregl from "maplibre-gl";
import type { Feature, FeatureCollection, Point, Polygon } from "geojson";
import type { InstitutionFeature } from "../../api/works";
import { mixHex } from "./choropleth";

type Theme = "light" | "dark";

// --- Level of detail ---
// Institutions come ranked by the backend (0 = biggest). At zoom z the top visibleCount(z) are
// shown, and each fades in over the last FADE share of that window, so zooming grows them out of
// the ground instead of popping them in. Exponential, since zoom itself is a log2 scale.
export function visibleCount(zoom: number): number {
  return 30 * Math.pow(1.72, zoom);
}
const FADE = 0.45;
// Labels only for the biggest share of what is shown.
const LABEL_SHARE = 1 / 8;

export function visibility(rank: number, zoom: number, share = 1): number {
  const t = visibleCount(zoom) * share;
  return Math.min(1, Math.max(0, (t - rank) / (FADE * t)));
}

function visExpr(zoom: number, share = 1): unknown[] {
  const t = visibleCount(zoom) * share;
  return ["min", 1, ["max", 0, ["/", ["-", t, ["get", "rank"]], FADE * t]]];
}

// Half-zoom stops: style expressions allow only one zoom interpolation per property, so the
// per-feature fade is sampled at each stop and interpolated between them on the GPU.
const ZOOM_STOPS = Array.from({ length: 41 }, (_, i) => i / 2);

function perZoom(valueAt: (zoom: number) => unknown, interpolation: unknown[] = ["linear"]): unknown[] {
  const expr: unknown[] = ["interpolate", interpolation, ["zoom"]];
  for (const z of ZOOM_STOPS) expr.push(z, valueAt(z));
  return expr;
}

// --- Sizes: pixels per zoom, converted to meters where geometry needs them ---
// Every institution has the same width; color and height carry the counts.
const RADIUS_PX_STOPS: Array<[zoom: number, px: number]> = [
  [1, 2.4],
  [4, 3.4],
  [7, 5],
  [10, 8],
  [14, 12],
  [18, 18],
];

// Pillar height in pixels (min..max by worksNorm). Pixel-based, so tall pillars never reach the
// camera at high zoom, where they would be clipped away.
const HEIGHT_PX_STOPS: Array<[zoom: number, pxMin: number, pxMax: number]> = [
  [1, 4, 12],
  [4, 6, 20],
  [7, 9, 30],
  [10, 14, 44],
  [14, 20, 60],
  [18, 28, 80],
];

function lerpStops(stops: number[][], zoom: number, col: number): number {
  if (zoom <= stops[0][0]) return stops[0][col];
  for (let i = 0; i < stops.length - 1; i++) {
    const [z0, z1] = [stops[i][0], stops[i + 1][0]];
    if (zoom <= z1) return stops[i][col] + ((zoom - z0) / (z1 - z0)) * (stops[i + 1][col] - stops[i][col]);
  }
  return stops[stops.length - 1][col];
}

export const radiusPxAt = (zoom: number) => lerpStops(RADIUS_PX_STOPS, zoom, 1);

// Web Mercator meters per pixel at the equator; times cos(latitude) elsewhere.
const metersPerPixelAtEquator = (zoom: number) => 156_543.03392 / Math.pow(2, zoom);

// Pillar height in meters at a zoom stop. Hovered pillars rise a little.
function heightMeters(zoom: number): unknown[] {
  const pxMin = lerpStops(HEIGHT_PX_STOPS, zoom, 1);
  const pxMax = lerpStops(HEIGHT_PX_STOPS, zoom, 2);
  return [
    "*",
    metersPerPixelAtEquator(zoom),
    ["get", "cosLat"],
    visExpr(zoom),
    ["+", pxMin, ["*", ["get", "worksNorm"], pxMax - pxMin]],
    ["case", ["boolean", ["feature-state", "hover"], false], 1.15, 1],
  ];
}

// Meters halve per zoom level, so exponential base 0.5 interpolates them exactly.
const PILLAR_HEIGHT = perZoom(heightMeters, ["exponential", 0.5]);

// --- Color: a smooth gradient over colorNorm (log-scaled blend of work and author counts) ---
export const COLOR_STOPS: Array<[t: number, color: string]> = [
  [0, "#1e3a8a"],
  [0.15, "#2563eb"],
  [0.3, "#0ea5e9"],
  [0.45, "#10b981"],
  [0.6, "#84cc16"],
  [0.75, "#f59e0b"],
  [0.9, "#f97316"],
  [1, "#dc2626"],
];

function colorExpr(lighten = 0): unknown[] {
  const expr: unknown[] = ["interpolate", ["linear"], ["get", "colorNorm"]];
  for (const [t, color] of COLOR_STOPS) expr.push(t, lighten ? mixHex(color, "#ffffff", lighten) : color);
  return expr;
}

const hoverColor = (hoverLighten: number) => [
  "case",
  ["boolean", ["feature-state", "hover"], false],
  colorExpr(hoverLighten),
  colorExpr(),
];

// --- Data ---

export type RankedInstitution = InstitutionFeature & {
  properties: InstitutionFeature["properties"] & { rank: number };
};

// `slot` of `shared`: institutions at the exact same coordinates (a university and its faculties)
// are spread in a small ring, else their pillars overlap and flicker.
type Norms = { worksNorm: number; colorNorm: number; cosLat: number; slot: number; shared: number };

// Log scale: counts are power-law distributed, so a linear one would flatten all but the biggest.
function logNorm(value: number, max: number): number {
  return max > 0 ? Math.min(1, Math.log1p(value) / Math.log1p(max)) : 0;
}

export type AnnotatedInstitutions = {
  features: Array<RankedInstitution & { norms: Norms }>;
  maxWorks: number;
  maxAuthors: number;
};

// Norms against the global maximum, so a pillar's height and color never change while panning.
export function annotate(features: RankedInstitution[]): AnnotatedInstitutions {
  const maxWorks = features.reduce((m, f) => Math.max(m, f.properties.workCount), 0);
  const maxAuthors = features.reduce((m, f) => Math.max(m, f.properties.authorCount), 0);
  const key = (f: RankedInstitution) => f.geometry.coordinates.map((c) => c.toFixed(4)).join(",");
  const shared = new Map<string, number>();
  for (const f of features) shared.set(key(f), (shared.get(key(f)) ?? 0) + 1);
  const taken = new Map<string, number>();
  return {
    maxWorks,
    maxAuthors,
    features: features.map((f) => {
      const worksNorm = logNorm(f.properties.workCount, maxWorks);
      const colorNorm = (worksNorm + logNorm(f.properties.authorCount, maxAuthors)) / 2;
      const cosLat = Math.cos((f.geometry.coordinates[1] * Math.PI) / 180);
      const slot = taken.get(key(f)) ?? 0;
      taken.set(key(f), slot + 1);
      return { ...f, norms: { worksNorm, colorNorm, cosLat, slot, shared: shared.get(key(f)) ?? 1 } };
    }),
  };
}

// Numeric feature id = rank, as feature-state needs numeric ids; the string id stays in properties.
function props(f: AnnotatedInstitutions["features"][number]) {
  return { ...f.properties, ...f.norms, id: f.id };
}

export function toPointFC(data: AnnotatedInstitutions): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: data.features.map((f): Feature<Point> => ({
      type: "Feature",
      id: f.properties.rank,
      geometry: f.geometry,
      properties: props(f),
    })),
  };
}

const CIRCLE_STEPS = 32;

function circleRing(lat: number, lng: number, radiusDeg: number): number[][] {
  // Plain lng/lat circle, widened by 1/cos(lat) so it stays round on screen.
  const lngScale = 1 / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
  const ring: number[][] = [];
  for (let i = 0; i <= CIRCLE_STEPS; i++) {
    const theta = (i / CIRCLE_STEPS) * 2 * Math.PI;
    ring.push([lng + radiusDeg * lngScale * Math.cos(theta), lat + radiusDeg * Math.sin(theta)]);
  }
  return ring;
}

export type Bounds = { west: number; south: number; east: number; north: number };

function inBounds([lng, lat]: number[], b: Bounds): boolean {
  if (lat < b.south || lat > b.north) return false;
  if (b.east - b.west >= 360) return true;
  const w = ((b.west + 540) % 360) - 180;
  const e = ((b.east + 540) % 360) - 180;
  return w <= e ? lng >= w && lng <= e : lng >= w || lng <= e;
}

// Padding beyond the view, so small pans reuse the built footprints.
export function padBounds(b: Bounds): Bounds {
  const padLng = Math.max(10, (b.east - b.west) / 2);
  const padLat = Math.max(10, (b.north - b.south) / 2);
  return {
    west: b.west - padLng,
    east: b.east + padLng,
    south: Math.max(-90, b.south - padLat),
    north: Math.min(90, b.north + padLat),
  };
}

export function containsBounds(outer: Bounds, inner: Bounds): boolean {
  return inner.west >= outer.west && inner.east <= outer.east && inner.south >= outer.south && inner.north <= outer.north;
}

// Center-to-center distance of clustered pillars, in pillar radii.
const PILLAR_SPACING = 2.3;

// Position of `slot` among `shared` institutions at one point, in spacing units: the biggest
// (slot 0, as data is biggest first) in the middle, the rest in hexagonal rings of 6, 12, 18...
// around it, which stays far more compact than one big ring.
export function clusterOffset(slot: number, shared: number): [number, number] {
  if (slot === 0) return [0, 0];
  let ring = 1;
  while (slot >= 1 + 3 * ring * (ring + 1)) ring++;
  const first = 1 + 3 * ring * (ring - 1);
  const inRing = Math.min(6 * ring, shared - first);
  const angle = ((slot - first) / inRing) * 2 * Math.PI + ring * 0.5;
  return [ring * Math.cos(angle), ring * Math.sin(angle)];
}

// Footprints are geometry, so their pixel width is baked for one zoom; rebuilt locally as the
// zoom changes. Only institutions that are (or are about to be) visible in `bounds` are built.
export function toFootprintFC(
  data: AnnotatedInstitutions,
  zoom: number,
  bounds: Bounds,
  widthFactor = 1,
): FeatureCollection<Polygon> {
  const pillarDeg = (radiusPxAt(zoom) * metersPerPixelAtEquator(zoom)) / 111_320;
  const radiusDeg = pillarDeg * widthFactor;
  const features: Feature<Polygon>[] = [];
  for (const f of data.features) {
    if (visibility(f.properties.rank, zoom + 0.75) <= 0) continue;
    if (!inBounds(f.geometry.coordinates, bounds)) continue;
    let [lng, lat] = f.geometry.coordinates;
    if (f.norms.shared > 1) {
      // Spacing from the pillar's own width, so the wider shadow discs stay centered under it.
      const [dx, dy] = clusterOffset(f.norms.slot, f.norms.shared);
      lng += (dx * PILLAR_SPACING * pillarDeg) / Math.max(f.norms.cosLat, 0.2);
      lat += dy * PILLAR_SPACING * pillarDeg;
    }
    features.push({
      type: "Feature",
      id: f.properties.rank,
      geometry: { type: "Polygon", coordinates: [circleRing(lat, lng, radiusDeg)] },
      properties: props(f),
    });
  }
  return { type: "FeatureCollection", features };
}

// --- Layers ---

export const POINT_SOURCE = "inst-points";
export const PILLAR_SOURCE = "inst-extrusion";
export const PILLAR_LAYER = "inst-extrusion";
export const PLINTH_SOURCE = "inst-plinth";
export const HIT_TEST_LAYER = "inst-circle";
export const PLINTH_WIDTH = 1.35;
const EMPTY_FC: FeatureCollection = { type: "FeatureCollection", features: [] };

const OPACITY_2D = 0.75;
// Pillars recede once the campus and building detail takes over.
const PILLAR_OPACITY = ["interpolate", ["linear"], ["zoom"], 12.5, 0.9, 14.5, 0.35];

const PLINTH_COLOR: Record<Theme, string> = { light: "#334155", dark: "#0b1220" };
const LABEL_COLOR: Record<Theme, { text: string; halo: string }> = {
  light: { text: "#0f172a", halo: "rgba(255,255,255,0.9)" },
  dark: { text: "#f1f5f9", halo: "rgba(15,23,42,0.9)" },
};
const CAMPUS_COLOR: Record<Theme, string> = { light: "#7c3aed", dark: "#a78bfa" };
const BUILDING_COLOR: Record<Theme, string> = { light: "#cbd5e1", dark: "#334155" };

// The basemap's own fonts: a font the style's glyph server lacks would fail every label.
function styleFont(map: maplibregl.Map): string[] {
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    const font = map.getLayoutProperty(layer.id, "text-font");
    if (Array.isArray(font) && font.every((f) => typeof f === "string")) return font as string[];
  }
  return ["Noto Sans Regular"];
}

// The basemap's vector source with the OpenMapTiles layers: campuses and buildings come from it.
// Found by a layer that reads "landuse", as the style also has a tile-less attribution source.
function basemapSource(map: maplibregl.Map): string | undefined {
  const layer = (map.getStyle().layers ?? []).find(
    (l) => "source-layer" in l && (l["source-layer"] === "landuse" || l["source-layer"] === "building"),
  );
  return layer && "source" in layer ? (layer.source as string) : undefined;
}

export function ensureInstitutionLayers(map: maplibregl.Map, theme: Theme) {
  for (const id of [POINT_SOURCE, PLINTH_SOURCE]) {
    if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: EMPTY_FC });
  }
  // No tile buffer: extrusions are not clipped per tile, so buffered copies overlap and flicker.
  if (!map.getSource(PILLAR_SOURCE)) map.addSource(PILLAR_SOURCE, { type: "geojson", data: EMPTY_FC, buffer: 0 });

  const base = basemapSource(map);
  if (base && !map.getLayer("campus-fill")) {
    // University and college grounds, the "you are in this city" detail at the closest zooms.
    const campus = ["in", ["get", "class"], ["literal", ["university", "college"]]];
    map.addLayer({
      id: "campus-fill",
      type: "fill",
      source: base,
      "source-layer": "landuse",
      minzoom: 11,
      filter: campus as never,
      paint: {
        "fill-color": CAMPUS_COLOR[theme],
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 13, 0.22] as never,
      },
    });
    map.addLayer({
      id: "campus-outline",
      type: "line",
      source: base,
      "source-layer": "landuse",
      minzoom: 11,
      filter: campus as never,
      paint: {
        "line-color": CAMPUS_COLOR[theme],
        "line-width": 1.5,
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 13, 0.8] as never,
      },
    });
    map.addLayer({
      id: "buildings-3d",
      type: "fill-extrusion",
      source: base,
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-extrusion-color": BUILDING_COLOR[theme],
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8] as never,
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0] as never,
        "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, 0.55] as never,
      },
    });
  }

  if (!map.getLayer("inst-heat")) {
    // A density glow for the whole-globe view, fading out as individual pillars take over.
    map.addLayer({
      id: "inst-heat",
      type: "heatmap",
      source: POINT_SOURCE,
      maxzoom: 5,
      paint: {
        "heatmap-weight": ["^", ["get", "worksNorm"], 2] as never,
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 0, 0.35, 4, 0.7] as never,
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 10, 4, 20] as never,
        "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 0, 0.4, 3, 0.25, 4.5, 0] as never,
        "heatmap-color": [
          "interpolate", ["linear"], ["heatmap-density"],
          0, "rgba(37,99,235,0)",
          0.3, "rgba(14,165,233,0.35)",
          0.6, "rgba(16,185,129,0.5)",
          0.85, "rgba(245,158,11,0.6)",
          1, "rgba(249,115,22,0.7)",
        ] as never,
      },
    });
  }

  // 2D dots, and in 3D the (transparent) hit target; see syncInstitutionLayers.
  if (!map.getLayer(HIT_TEST_LAYER)) {
    map.addLayer({
      id: HIT_TEST_LAYER,
      type: "circle",
      source: POINT_SOURCE,
      paint: {
        "circle-radius": perZoom((z) => ["*", radiusPxAt(z), ["+", 0.5, ["*", 0.5, visExpr(z)]]]) as never,
        "circle-color": hoverColor(0.4) as never,
        "circle-stroke-width": 0.8,
        "circle-stroke-color": "rgba(0,0,0,0.35)",
      },
    });
  }

  if (!map.getLayer("inst-plinth")) {
    // A flat shadow disc: a low extrusion here z-fights with the ground on the globe.
    map.addLayer({
      id: "inst-plinth",
      type: "fill",
      source: PLINTH_SOURCE,
      // Only once pillars stand apart; at lower zooms neighbouring bases overlap.
      minzoom: 5,
      paint: {
        "fill-color": PLINTH_COLOR[theme],
        "fill-opacity": perZoom((z) => ["*", 0.35, visExpr(z)]) as never,
      },
    });
  }

  if (!map.getLayer(PILLAR_LAYER)) {
    map.addLayer({
      id: PILLAR_LAYER,
      type: "fill-extrusion",
      source: PILLAR_SOURCE,
      paint: {
        "fill-extrusion-color": hoverColor(0.3) as never,
        "fill-extrusion-opacity": PILLAR_OPACITY as never,
        "fill-extrusion-height": PILLAR_HEIGHT as never,
        "fill-extrusion-vertical-gradient": true,
      },
    });
  }

  if (!map.getLayer("inst-label")) {
    map.addLayer({
      id: "inst-label",
      type: "symbol",
      source: POINT_SOURCE,
      minzoom: 3.5,
      layout: {
        "text-field": ["get", "name"],
        "text-font": styleFont(map),
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10, 10, 12, 15, 13] as never,
        "text-max-width": 9,
        "text-anchor": "top",
        "text-offset": [0, 0.9],
        "symbol-sort-key": ["get", "rank"] as never,
      },
      paint: {
        "text-color": LABEL_COLOR[theme].text,
        "text-halo-color": LABEL_COLOR[theme].halo,
        "text-halo-width": 1.4,
        "text-opacity": perZoom((z) => visExpr(z, LABEL_SHARE)) as never,
      },
    });
  }
  map.setLight({ anchor: "viewport", color: "#ffffff", intensity: 0.45, position: [1.5, 210, 40] });
}

const OPACITY_2D_EXPR = perZoom((z) => ["*", OPACITY_2D, visExpr(z)]);
const STROKE_2D_EXPR = perZoom((z) => visExpr(z));

// In 3D the circles stay at opacity 0 rather than hidden: queryRenderedFeatures skips hidden layers,
// and pillars lean with the globe's curvature but hit-test flat, so they are unreliable click targets.
export function syncInstitutionLayers(map: maplibregl.Map, isGlobe: boolean, show: boolean) {
  const vis = (on: boolean) => (on ? "visible" : "none");
  if (map.getLayer(HIT_TEST_LAYER)) {
    map.setLayoutProperty(HIT_TEST_LAYER, "visibility", vis(show));
    map.setPaintProperty(HIT_TEST_LAYER, "circle-opacity", (isGlobe ? 0 : OPACITY_2D_EXPR) as never);
    map.setPaintProperty(HIT_TEST_LAYER, "circle-stroke-opacity", (isGlobe ? 0 : STROKE_2D_EXPR) as never);
  }
  for (const id of [PILLAR_LAYER, "inst-plinth"]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis(show && isGlobe));
  }
  for (const id of ["inst-heat", "inst-label"]) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis(show));
  }
}

export const COLOR_GRADIENT_CSS = `linear-gradient(90deg, ${COLOR_STOPS.map(([t, c]) => `${c} ${t * 100}%`).join(", ")})`;
