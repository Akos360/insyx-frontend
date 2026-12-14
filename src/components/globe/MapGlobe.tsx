import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import { MdMyLocation } from "react-icons/md";
import { BsCamera, BsFullscreen, BsFullscreenExit, BsEye, BsEyeSlash } from "react-icons/bs";
import { LuWaypoints } from "react-icons/lu";
import { useTheme } from "../../theme/useTheme";
import {
  getCountryCollaborations,
  getInstitutionCollaborators,
  getInstitutionsByCountry,
  getInstitutionsMap,
  type CountryWorkCount,
  type InstitutionFeature,
  type InstitutionFeatureCollection,
} from "../../api/works";
import { loadGlobeView, saveGlobeView, DEFAULT_CENTER } from "./globeViewStore";
import GlobeFetchNotice from "./GlobeFetchNotice";
import { CHOROPLETH_RANGE, choroplethColorExpr } from "./choropleth";
import { arcsToGeoJson, type Arc } from "./arcs";
import { countryName } from "../../charts/buildChartOption";
import "./MapGlobe.css";

// The worker imports a shared module by relative path, so both are copied verbatim into public/
// (scripts/copy-maplibre-worker.mjs) instead of Vite's hashed /assets/ output.
maplibregl.setWorkerUrl(`${import.meta.env.BASE_URL}vendor/maplibre/maplibre-gl-worker.mjs`);

const KEY = import.meta.env.VITE_MAPTILER_KEY as string;

const STYLE_LIGHT = `https://api.maptiler.com/maps/dataviz-light/style.json?key=${KEY}`;
const STYLE_DARK  = `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${KEY}`;

// MapTiler's dataviz styles draw country borders in a near-invisible gray by design.
// Reapplied on every style.load, since setStyle recreates the whole style.
const COUNTRY_BORDER_LAYER_ID = "Country border";

function emphasizeCountryBorders(map: maplibregl.Map, theme: "light" | "dark") {
  if (!map.getLayer(COUNTRY_BORDER_LAYER_ID)) return;
  map.setPaintProperty(COUNTRY_BORDER_LAYER_ID, "line-color", theme === "dark" ? "#cbd5e1" : "#475569");
  map.setPaintProperty(COUNTRY_BORDER_LAYER_ID, "line-opacity", 1);
  map.setPaintProperty(COUNTRY_BORDER_LAYER_ID, "line-width", [
    "interpolate", ["linear"], ["zoom"],
    1, 1.2,
    4, 1.8,
    8, 3,
    12, 4.5,
    18, 6,
    22, 7.5,
  ] as never);
}

// dataviz-light paints land and water in near-identical grays, so the globe washed into
// the light page. Blue water and white land give it an outline.
function recolorLightBase(map: maplibregl.Map, theme: "light" | "dark") {
  if (theme !== "light") return;
  if (map.getLayer("Background")) map.setPaintProperty("Background", "background-color", "#ffffff");
  if (map.getLayer("Water")) map.setPaintProperty("Water", "fill-color", "#c9dcf2");
  if (map.getLayer("Water shadow")) map.setPaintProperty("Water shadow", "fill-color", "#b4cbe6");
}

// --- 2D choropleth: countries shaded by paper count ---

// MapTiler's countries tileset: `level` 0 = country, `iso_a2` matches /works/institutions/by-country.
const COUNTRY_SOURCE_ID = "countries";
const COUNTRY_FILL_LAYER_ID = "country-fill";
const COUNTRY_TILES_URL = `https://api.maptiler.com/tiles/countries/tiles.json?key=${KEY}`;

function syncCountryLayer(map: maplibregl.Map, counts: CountryWorkCount[] | null, theme: "light" | "dark", isGlobe: boolean) {
  if (!counts) return;
  if (!map.getSource(COUNTRY_SOURCE_ID)) {
    map.addSource(COUNTRY_SOURCE_ID, { type: "vector", url: COUNTRY_TILES_URL });
  }
  if (!map.getLayer(COUNTRY_FILL_LAYER_ID)) {
    map.addLayer(
      {
        id: COUNTRY_FILL_LAYER_ID,
        type: "fill",
        source: COUNTRY_SOURCE_ID,
        "source-layer": "administrative",
        filter: ["==", ["get", "level"], 0],
        paint: { "fill-opacity": 0.85 },
      },
      // Under the borders and labels, above land and water.
      map.getLayer(COUNTRY_BORDER_LAYER_ID) ? COUNTRY_BORDER_LAYER_ID : undefined,
    );
  }
  map.setPaintProperty(COUNTRY_FILL_LAYER_ID, "fill-color", choroplethColorExpr(counts, theme) as never);
  map.setLayoutProperty(COUNTRY_FILL_LAYER_ID, "visibility", isGlobe ? "none" : "visible");
}

// Degrees of bbox padding beyond the viewport, so small pans don't refetch.
const BBOX_PAD = 10;

// Debounce between the last map movement and the fetch; short because the backend caches.
const FETCH_DEBOUNCE_MS = 150;

// --- Zoom-responsive sizing ---
// Every institution has the same width; only color (and 3D height) carry counts.
// 2D uses a zoom expression on the GPU. The 3D footprint is baked into geometry, so it is
// resized from the current zoom on each fetch (correct once the gesture stops).
const RADIUS_PX_STOPS: Array<[zoom: number, px: number]> = [
  [1, 3],
  [4, 4.5],
  [7, 6],
  [10, 9],
  [14, 13],
  [18, 20],
];

function radiusPxAt(zoom: number): number {
  const stops = RADIUS_PX_STOPS;
  for (let i = 0; i < stops.length - 1; i++) {
    const [z0, px0] = stops[i];
    const [z1, px1] = stops[i + 1];
    if (zoom >= z0 && zoom <= z1) {
      const t = z1 === z0 ? 0 : (zoom - z0) / (z1 - z0);
      return px0 + t * (px1 - px0);
    }
  }
  return zoom < stops[0][0] ? stops[0][1] : stops[stops.length - 1][1];
}

// radiusPxAt() as a MapLibre zoom expression.
function radiusExpr(): unknown[] {
  const expr: unknown[] = ["interpolate", ["linear"], ["zoom"]];
  for (const [zoom, px] of RADIUS_PX_STOPS) expr.push(zoom, px);
  return expr;
}

// Web Mercator meters per pixel, to turn target pixel sizes into meters.
function metersPerPixelAt(lat: number, zoom: number): number {
  return (156_543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

// Pixel radius to the degree radius circleRing() needs.
function footprintRadiusDeg(radiusPx: number, lat: number, zoom: number): number {
  return (radiusPx * metersPerPixelAt(lat, zoom)) / 111_320; // meters per degree of latitude
}

// Pillar height in pixels per zoom (min..max by worksNorm), converted to meters at fetch time.
// Camera altitude scales with metersPerPixelAt() too, so pillars stay a bounded fraction of it.
// Fixed-meter heights put the camera inside tall pillars at high zoom, where they get clipped away.
const HEIGHT_PX_STOPS: Array<[zoom: number, pxMin: number, pxMax: number]> = [
  [1, 4, 10],
  [4, 6, 16],
  [7, 9, 24],
  [10, 14, 38],
  [14, 20, 56],
  [18, 28, 78],
];

function heightPxAt(zoom: number, norm: number): number {
  const stops = HEIGHT_PX_STOPS;
  let lo = stops[0];
  let hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (zoom >= stops[i][0] && zoom <= stops[i + 1][0]) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }
  if (zoom <= stops[0][0]) hi = lo;
  if (zoom >= stops[stops.length - 1][0]) lo = hi;
  const t = hi[0] === lo[0] ? 0 : (zoom - lo[0]) / (hi[0] - lo[0]);
  const pxMin = lo[1] + t * (hi[1] - lo[1]);
  const pxMax = lo[2] + t * (hi[2] - lo[2]);
  return pxMin + norm * (pxMax - pxMin);
}

// --- Color: a smooth gradient over colorNorm (log-scaled blend of work and author counts) ---
const COLOR_STOPS: Array<[t: number, color: string]> = [
  [0,    "#1e3a8a"],
  [0.15, "#2563eb"],
  [0.3,  "#0ea5e9"],
  [0.45, "#10b981"],
  [0.6,  "#84cc16"],
  [0.75, "#f59e0b"],
  [0.9,  "#f97316"],
  [1,    "#dc2626"],
];

function colorExpr(propertyName: string): unknown[] {
  const expr: unknown[] = ["interpolate", ["linear"], ["get", propertyName]];
  for (const [t, color] of COLOR_STOPS) expr.push(t, color);
  return expr;
}

// Slightly transparent so institutions don't hide the map.
const INSTITUTION_OPACITY = 0.62;

// The globe's diameter is 512 * 2^zoom / PI px regardless of container size,
// so zoom is computed from the container to fit both the preview card and /globe.
const GLOBE_FILL_FRACTION = 0.82; // sphere diameter as a fraction of the smaller container dimension
const GLOBE_FIT_MIN_ZOOM = 0;
const GLOBE_FIT_MAX_ZOOM = 3;

function fitZoomToContainer(widthPx: number, heightPx: number): number {
  const sizePx = Math.min(widthPx, heightPx);
  if (!(sizePx > 0)) return GLOBE_FIT_MIN_ZOOM;
  const diameterPx = sizePx * GLOBE_FILL_FRACTION;
  const zoom = Math.log2((diameterPx * Math.PI) / 512);
  return Math.min(Math.max(zoom, GLOBE_FIT_MIN_ZOOM), GLOBE_FIT_MAX_ZOOM);
}

export type ClickedInstitution = {
  id: string;
  name: string;
  workCount: number;
  authorCount: number;
  citationCount: number;
  countryCode: string;
};

type MapGlobeProps = {
  compact?: boolean;
  onInstitutionClick?: (inst: ClickedInstitution) => void;
};

// --- GeoJSON builders — institution bars ---

// Fewer sides read as a polygon, especially once the globe's curvature distorts them.
const CIRCLE_STEPS = 48;

function circleRing(lat: number, lng: number, radiusDeg: number): number[][] {
  // Plain lng/lat circle: not geo-correct at high latitudes, but fine at the zooms shown.
  const ring: number[][] = [];
  for (let i = 0; i <= CIRCLE_STEPS; i++) {
    const theta = (i / CIRCLE_STEPS) * 2 * Math.PI;
    ring.push([lng + radiusDeg * Math.cos(theta), lat + radiusDeg * Math.sin(theta)]);
  }
  return ring;
}

// Log-interpolates `value` (0..max) into [outMin, outMax]. Counts are power-law
// distributed, so a linear scale would make all but the biggest institution negligible.
function scale(value: number, max: number, outMin: number, outMax: number): number {
  if (max <= 0) return outMin;
  const t = Math.min(Math.max(Math.log1p(value) / Math.log1p(max), 0), 1);
  return outMin + t * (outMax - outMin);
}

// worksNorm drives 3D height; colorNorm (works and authors averaged) drives color.
// Both are relative to the biggest institution on screen. The maxima feed the legend's real counts.
function withNorms<T extends { properties: { authorCount: number; workCount: number } }>(
  features: T[],
): { features: Array<T & { worksNorm: number; colorNorm: number }>; maxAuthors: number; maxWorks: number } {
  const maxAuthors = features.reduce((m, f) => Math.max(m, f.properties.authorCount), 0);
  const maxWorks   = features.reduce((m, f) => Math.max(m, f.properties.workCount), 0);
  const annotated = features.map((f) => {
    const authorsNorm = scale(f.properties.authorCount, maxAuthors, 0, 1);
    const worksNorm   = scale(f.properties.workCount, maxWorks, 0, 1);
    return { ...f, worksNorm, colorNorm: (authorsNorm + worksNorm) / 2 };
  });
  return { features: annotated, maxAuthors, maxWorks };
}

type AnnotatedInstitutionFeature = ReturnType<typeof withNorms<InstitutionFeature>>["features"][number];

// 2D: plain points; the circle layer sizes and colors them via paint expressions.
function toPointFC(annotated: AnnotatedInstitutionFeature[]): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: annotated.map((f): Feature<Point> => ({
      type: "Feature",
      id: f.id,
      geometry: f.geometry,
      properties: { ...f.properties, colorNorm: f.colorNorm, id: f.id },
    })),
  };
}

// 3D: footprint polygons and heights in meters, both from the current zoom.
function toExtrusionFC(annotated: AnnotatedInstitutionFeature[], zoom: number): FeatureCollection<Polygon> {
  return {
    type: "FeatureCollection",
    features: annotated.map((f): Feature<Polygon> => {
      const [lng, lat] = f.geometry.coordinates;
      const radiusDeg = footprintRadiusDeg(radiusPxAt(zoom), lat, zoom);
      const height = heightPxAt(zoom, f.worksNorm) * metersPerPixelAt(lat, zoom);
      return {
        type: "Feature",
        id: f.id,
        geometry: { type: "Polygon", coordinates: [circleRing(lat, lng, radiusDeg)] },
        // `id` duplicated into properties: MapLibre turns a string feature id into an
        // internal numeric one on click events, but leaves properties untouched.
        properties: { ...f.properties, height, colorNorm: f.colorNorm, id: f.id },
      };
    }),
  };
}

const EMPTY_POINT_FC: FeatureCollection<Point> = { type: "FeatureCollection", features: [] };
const EMPTY_POLY_FC: FeatureCollection<Polygon> = { type: "FeatureCollection", features: [] };

// --- Layer management ---

// Clicks and hover resolve against inst-circle only (see syncInstitutionLayers).
const HIT_TEST_LAYER_IDS = ["inst-circle"];

const ARC_SOURCE_ID = "collab-arcs";
const ARC_COLOR: Record<"light" | "dark", string> = { light: "#c2410c", dark: "#fbbf24" };
const EMPTY_LINE_FC: FeatureCollection<LineString> = { type: "FeatureCollection", features: [] };

// Collaboration arcs, below the institution layers so institutions stay clickable.
function ensureArcLayer(map: maplibregl.Map, theme: "light" | "dark", data: FeatureCollection<LineString>) {
  if (!map.getSource(ARC_SOURCE_ID)) map.addSource(ARC_SOURCE_ID, { type: "geojson", data });
  else (map.getSource(ARC_SOURCE_ID) as maplibregl.GeoJSONSource).setData(data);
  if (!map.getLayer(ARC_SOURCE_ID)) {
    map.addLayer(
      {
        id: ARC_SOURCE_ID,
        type: "line",
        source: ARC_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["linear"], ["get", "weight"], 0, 0.6, 1, 4.5] as never,
          "line-opacity": ["interpolate", ["linear"], ["get", "weight"], 0, 0.2, 1, 0.85] as never,
        },
      },
      map.getLayer("inst-circle") ? "inst-circle" : undefined,
    );
  }
  map.setPaintProperty(ARC_SOURCE_ID, "line-color", ARC_COLOR[theme]);
}

function ensureLayers(map: maplibregl.Map) {
  if (!map.getSource("inst-points")) {
    map.addSource("inst-points", { type: "geojson", data: EMPTY_POINT_FC });
  }
  if (!map.getSource("inst-extrusion")) {
    map.addSource("inst-extrusion", { type: "geojson", data: EMPTY_POLY_FC });
  }

  // 2D circles, resized on the GPU by a zoom expression. Also the hit target in 3D
  // (transparent there, not hidden; see syncInstitutionLayers).
  if (!map.getLayer("inst-circle")) {
    map.addLayer({
      id: "inst-circle",
      type: "circle",
      source: "inst-points",
      paint: {
        "circle-radius": radiusExpr() as never,
        "circle-color": colorExpr("colorNorm") as never,
        "circle-opacity": INSTITUTION_OPACITY,
        "circle-stroke-width": 0.6,
        "circle-stroke-color": "rgba(0,0,0,0.25)",
        "circle-stroke-opacity": 1,
      },
    });
  }

  // 3D pillars, globe mode only. Visual only, never queried for clicks.
  if (!map.getLayer("inst-extrusion")) {
    map.addLayer({
      id: "inst-extrusion",
      type: "fill-extrusion",
      source: "inst-extrusion",
      paint: {
        "fill-extrusion-color": colorExpr("colorNorm") as never,
        "fill-extrusion-opacity": INSTITUTION_OPACITY,
        // Already in meters for the current zoom (see toExtrusionFC).
        "fill-extrusion-height": ["get", "height"] as never,
        "fill-extrusion-base": 0,
      },
    });
  }
}

// In 3D inst-circle stays visible at opacity 0: queryRenderedFeatures skips `visibility: none` layers.
// Pillars lean with the globe's curvature but hit-test on their flat footprint, so far from
// the center clicks miss them; the circle has no lean, so it is a reliable click target.
function syncInstitutionLayers(map: maplibregl.Map, isGlobe: boolean, showInstitutions: boolean) {
  if (map.getLayer("inst-circle")) {
    map.setLayoutProperty("inst-circle", "visibility", showInstitutions ? "visible" : "none");
    map.setPaintProperty("inst-circle", "circle-opacity", isGlobe ? 0 : INSTITUTION_OPACITY);
    map.setPaintProperty("inst-circle", "circle-stroke-opacity", isGlobe ? 0 : 1);
  }
  if (map.getLayer("inst-extrusion")) {
    map.setLayoutProperty("inst-extrusion", "visibility", showInstitutions && isGlobe ? "visible" : "none");
  }
}

// COLOR_STOPS as CSS, for the legend.
const COLOR_GRADIENT_CSS = `linear-gradient(90deg, ${COLOR_STOPS.map(([t, c]) => `${c} ${t * 100}%`).join(", ")})`;

// Explains what color and height encode; the max counts say "big compared to what".
// `compact` (the home-page preview) keeps only the institution scale.
function InstitutionLegend({
  compact,
  isGlobe,
  showInstitutions,
  maxAuthors,
  maxWorks,
  maxCountryWorks,
  theme,
  arcsLabel,
}: {
  compact: boolean;
  isGlobe: boolean;
  showInstitutions: boolean;
  maxAuthors: number;
  maxWorks: number;
  maxCountryWorks: number;
  theme: "light" | "dark";
  arcsLabel: string | null;
}) {
  const [low, high] = CHOROPLETH_RANGE[theme];
  const showCountries = !compact && !isGlobe && maxCountryWorks > 0;
  return (
    <div className={compact ? "globeLegend globeLegendCompact" : "globeLegend"}>
      {showInstitutions && (
        <div className="globeLegendGroup">
          <div className="globeLegendTitle">
            Institutions
            {!compact && <span className="globeLegendHint"> · each {isGlobe ? "pillar" : "dot"} is one institution</span>}
          </div>
          <div className="globeLegendScale">
            <span className="globeLegendGradient" style={{ background: COLOR_GRADIENT_CSS }} />
            <div className="globeLegendEnds">
              <span>fewer</span>
              <span>more papers &amp; authors</span>
            </div>
          </div>
          {isGlobe && (
            <div className="globeLegendRow">
              <span className="globeLegendHeightBars">
                <span className="globeLegendBar globeLegendBarSm" />
                <span className="globeLegendBar globeLegendBarMd" />
                <span className="globeLegendBar globeLegendBarLg" />
              </span>
              <span>taller pillar = more papers</span>
            </div>
          )}
          {!compact && (maxAuthors > 0 || maxWorks > 0) && (
            <div className="globeLegendRange">
              Largest in view: {maxWorks.toLocaleString()} papers · {maxAuthors.toLocaleString()} authors
            </div>
          )}
        </div>
      )}
      {showCountries && (
        <div className="globeLegendGroup">
          <div className="globeLegendTitle">Countries</div>
          <div className="globeLegendScale">
            <span className="globeLegendGradient" style={{ background: `linear-gradient(90deg, ${low}, ${high})` }} />
            <div className="globeLegendEnds">
              <span>fewer</span>
              <span>{maxCountryWorks.toLocaleString()} papers (max)</span>
            </div>
          </div>
        </div>
      )}
      {!compact && arcsLabel && (
        <div className="globeLegendGroup">
          <div className="globeLegendRow">
            <span className="globeLegendLine" style={{ background: ARC_COLOR[theme] }} />
            <span>{arcsLabel}</span>
          </div>
          <div className="globeLegendHint">thicker line = more shared papers</div>
        </div>
      )}
      {!compact && (showInstitutions || showCountries) && (
        <div className="globeLegendNote">Log scale, so a few very large ones don&apos;t wash out the rest.</div>
      )}
    </div>
  );
}

// --- Component ---

export default function MapGlobe({ compact = false, onInstitutionClick }: MapGlobeProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef   = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<maplibregl.Map | null>(null);

  // Refs mirror state so event callbacks see current values without re-registering listeners.
  const themeRef  = useRef(theme);
  themeRef.current = theme;

  const onInstClickRef = useRef(onInstitutionClick);
  onInstClickRef.current = onInstitutionClick;

  // Seeded once from the saved camera, so the globe reopens where it was left.
  const initialViewRef = useRef<ReturnType<typeof loadGlobeView> | null>(null);
  if (initialViewRef.current === null) initialViewRef.current = loadGlobeView(compact);
  const initialView = initialViewRef.current;

  const [isGlobe, setIsGlobe] = useState(initialView.isGlobe);
  const isGlobeRef = useRef(isGlobe);
  isGlobeRef.current = isGlobe;

  const [showInstitutions, setShowInstitutions] = useState(initialView.showInstitutions);
  const showInstitutionsRef = useRef(showInstitutions);
  showInstitutionsRef.current = showInstitutions;

  // Collaboration arcs: a clicked institution's partners win over the country
  // arcs toggle; clicking empty map clears the institution.
  const [showArcs, setShowArcs] = useState(initialView.showArcs ?? false);
  const [selectedInst, setSelectedInst] = useState<{ id: string; name: string; coords: [number, number] } | null>(null);
  const [arcs, setArcs] = useState<Arc[]>([]);
  const arcDataRef = useRef<FeatureCollection<LineString>>(EMPTY_LINE_FC);

  useEffect(() => {
    saveGlobeView({ showArcs });
  }, [showArcs]);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<Arc[]> => {
      if (selectedInst) {
        const partners = await getInstitutionCollaborators(selectedInst.id);
        return partners.map((p) => ({
          from: selectedInst.coords,
          to: p.coordinates,
          paperCount: p.paperCount,
          label: p.name,
        }));
      }
      if (!showArcs) return [];
      const pairs = await getCountryCollaborations();
      return pairs.map((p) => ({
        from: p.from,
        to: p.to,
        paperCount: p.paperCount,
        label: `${countryName(p.a)} – ${countryName(p.b)}`,
      }));
    };
    load()
      .then((next) => {
        if (!cancelled) setArcs(next);
      })
      .catch((err) => console.error("[MapGlobe] collaboration arcs fetch error", err));
    return () => {
      cancelled = true;
    };
  }, [showArcs, selectedInst]);

  useEffect(() => {
    arcDataRef.current = arcsToGeoJson(arcs);
    const map = mapRef.current;
    if (map?.isStyleLoaded()) ensureArcLayer(map, themeRef.current, arcDataRef.current);
  }, [arcs]);

  const arcsLabel = selectedInst
    ? arcs.length
      ? `shared papers: ${selectedInst.name} and its top ${arcs.length} partner institutions`
      : `${selectedInst.name}: no co-authoring institutions on the map`
    : showArcs && arcs.length
      ? `shared papers between countries (top ${arcs.length})`
      : null;

  // Paper count per country for the 2D choropleth; fetched once (whole dataset, not per view).
  const [countryCounts, setCountryCounts] = useState<CountryWorkCount[] | null>(null);
  const countryCountsRef = useRef(countryCounts);
  countryCountsRef.current = countryCounts;

  useEffect(() => {
    if (compact) return;
    getInstitutionsByCountry()
      .then(setCountryCounts)
      .catch((err) => console.error("[MapGlobe] country counts fetch error", err));
  }, [compact]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const fetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Largest counts on screen, for the legend.
  const [legendStats, setLegendStats] = useState({ maxAuthors: 0, maxWorks: 0 });

  // Shown as a notice, else a failed fetch leaves the globe silently empty.
  const [institutionsFailed, setInstitutionsFailed] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const { clientWidth, clientHeight } = containerRef.current;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: themeRef.current === "dark" ? STYLE_DARK : STYLE_LIGHT,
      center: initialView.center,
      zoom: fitZoomToContainer(clientWidth, clientHeight),
      pitch: initialView.pitch,
      bearing: initialView.bearing,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true }),
      "top-right",
    );

    const applyAll = () => {
      map.setProjection({ type: isGlobeRef.current ? "globe" : "mercator" });
      ensureLayers(map);
      ensureArcLayer(map, themeRef.current, arcDataRef.current);
      syncInstitutionLayers(map, isGlobeRef.current, showInstitutionsRef.current);
      emphasizeCountryBorders(map, themeRef.current);
      recolorLightBase(map, themeRef.current);
      syncCountryLayer(map, countryCountsRef.current, themeRef.current, isGlobeRef.current);
      scheduleFetch(map);
    };

    // `load` fires on first full render; `style.load` fires on every setStyle
    // (theme swaps). Custom layers are wiped on setStyle, so we re-add them both times.
    map.once("load",     applyAll);
    map.on("style.load", applyAll);

    map.on("moveend", () => scheduleFetch(map));
    map.on("zoomend", () => scheduleFetch(map));

    // Persist the camera on every change, Recenter's flyTo included.
    const persistCamera = () => {
      saveGlobeView({
        center: map.getCenter().toArray() as [number, number],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    };
    map.on("moveend", persistCamera);
    map.on("zoomend", persistCamera);
    map.on("pitchend", persistCamera);
    map.on("rotateend", persistCamera);

    // A small box around the cursor, not a single pixel, so small targets are easier to hit.
    const CLICK_HIT_PADDING_PX = 6;

    function institutionAt(point: maplibregl.Point): maplibregl.MapGeoJSONFeature | undefined {
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [
        [point.x - CLICK_HIT_PADDING_PX, point.y - CLICK_HIT_PADDING_PX],
        [point.x + CLICK_HIT_PADDING_PX, point.y + CLICK_HIT_PADDING_PX],
      ];
      return map.queryRenderedFeatures(box, { layers: HIT_TEST_LAYER_IDS })[0];
    }

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      const f = institutionAt(e.point);
      if (!f) {
        setSelectedInst(null);
        return;
      }
      const p = f.properties as Record<string, unknown>;
      setSelectedInst({
        id: String(p.id ?? f.id ?? p.name),
        name: String(p.name ?? ""),
        coords: (f.geometry as Point).coordinates as [number, number],
      });
      onInstClickRef.current?.({
        id:            String(p.id ?? f.id ?? p.name),
        name:          String(p.name ?? ""),
        workCount:     Number(p.workCount ?? 0),
        authorCount:   Number(p.authorCount ?? 0),
        citationCount: Number(p.citationCount ?? 0),
        countryCode:   String(p.countryCode ?? ""),
      });
    });
    map.on("mousemove", (e: maplibregl.MapMouseEvent) => {
      map.getCanvas().style.cursor = institutionAt(e.point) ? "pointer" : "";
    });

    mapRef.current = map;
    return () => {
      if (fetchTimerRef.current) clearTimeout(fetchTimerRef.current);
      map.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Skip the first run: the map was created with the correct style.
  const themeInitialized = useRef(false);
  useEffect(() => {
    if (!themeInitialized.current) { themeInitialized.current = true; return; }
    mapRef.current?.setStyle(theme === "dark" ? STYLE_DARK : STYLE_LIGHT);
  }, [theme]);

  useEffect(() => {
    saveGlobeView({ isGlobe });
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setProjection({ type: isGlobe ? "globe" : "mercator" });
    syncInstitutionLayers(map, isGlobe, showInstitutionsRef.current);
    syncCountryLayer(map, countryCountsRef.current, themeRef.current, isGlobe);
  }, [isGlobe]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncCountryLayer(map, countryCounts, themeRef.current, isGlobeRef.current);
  }, [countryCounts]);

  useEffect(() => {
    saveGlobeView({ showInstitutions });
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncInstitutionLayers(map, isGlobeRef.current, showInstitutions);
  }, [showInstitutions]);

  // --- Data fetching ---

  function scheduleFetch(map: maplibregl.Map) {
    if (fetchTimerRef.current) clearTimeout(fetchTimerRef.current);
    fetchTimerRef.current = setTimeout(() => doFetchInstitutions(map), FETCH_DEBOUNCE_MS);
  }

  async function doFetchInstitutions(map: maplibregl.Map) {
    const bounds = map.getBounds();
    const zoom = map.getZoom();
    try {
      const fc: InstitutionFeatureCollection = await getInstitutionsMap({
        zoom,
        // Clamped, or the padded bbox at low zoom fails the backend's DTO validation.
        // Safe across the antimeridian: the backend treats minLng > maxLng as a wrap.
        minLng: Math.max(bounds.getWest()  - BBOX_PAD, -180),
        maxLng: Math.min(bounds.getEast()  + BBOX_PAD,  180),
        minLat: Math.max(bounds.getSouth() - BBOX_PAD, -90),
        maxLat: Math.min(bounds.getNorth() + BBOX_PAD,  90),
      });
      if (mapRef.current !== map) return;
      // Both sources stay populated, so toggling 2D/3D never waits on a refetch.
      const { features: annotated, maxAuthors, maxWorks } = withNorms(fc.features);
      const pointSrc = map.getSource("inst-points") as maplibregl.GeoJSONSource | undefined;
      const polySrc  = map.getSource("inst-extrusion") as maplibregl.GeoJSONSource | undefined;
      pointSrc?.setData(toPointFC(annotated));
      polySrc?.setData(toExtrusionFC(annotated, zoom));
      setLegendStats({ maxAuthors, maxWorks });
      setInstitutionsFailed(false);
    } catch (err) {
      console.error("[MapGlobe] institutions fetch error", err);
      if (mapRef.current === map) setInstitutionsFailed(true);
    }
  }

  async function retryInstitutions() {
    const map = mapRef.current;
    if (!map) return;
    setIsRetrying(true);
    await doFetchInstitutions(map); // never throws — failures land in institutionsFailed
    setIsRetrying(false);
  }

  // --- UI handlers ---

  function handleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrapperRef.current?.requestFullscreen();
  }

  function handleScreenshot() {
    const map = mapRef.current;
    if (!map) return;
    map.once("render", () => {
      map.getCanvas().toBlob((blob: Blob | null) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `globe-${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }, "image/png");
    });
    map.triggerRepaint();
  }

  function handleRecenter() {
    const map = mapRef.current;
    if (!map) return;
    const { clientWidth, clientHeight } = map.getContainer();
    map.flyTo({
      center: DEFAULT_CENTER,
      zoom: fitZoomToContainer(clientWidth, clientHeight),
      bearing: 0,
      // A nonzero pitch pushes the globe down and crops its top edge.
      pitch: 0,
      duration: 800,
    });
  }

  return (
    <div ref={wrapperRef} className={compact ? "mapGlobeWrapper mapGlobeWrapperCompact" : "mapGlobeWrapper"}>
      <div ref={containerRef} className="mapGlobe" />
      <button
        className="globeBtn globeProjectionToggle"
        onClick={() => setIsGlobe((g) => !g)}
        title={isGlobe ? "Switch to 2D map" : "Switch to 3D globe"}
      >
        {isGlobe ? "2D" : "3D"}
      </button>
      <button className="globeBtn globeResetBtn" onClick={handleRecenter} title="Reset to default view">
        <MdMyLocation size={14} />
      </button>
      {!compact && (
        <>
          <button className="globeBtn globeScreenshotBtn" onClick={handleScreenshot} title="Save screenshot">
            <BsCamera size={13} />
          </button>
          <button
            className="globeBtn globeFullscreenBtn"
            onClick={handleFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <BsFullscreenExit size={12} /> : <BsFullscreen size={12} />}
          </button>
        </>
      )}
      <button
        className="globeBtn globeInstitutionsToggleBtn"
        onClick={() => setShowInstitutions((s) => !s)}
        title={showInstitutions ? "Hide institutions" : "Show institutions"}
      >
        {showInstitutions ? <BsEye size={14} /> : <BsEyeSlash size={14} />}
      </button>
      {!compact && (
        <button
          className={showArcs ? "globeBtn globeArcsToggleBtn globeArcsToggleBtnOn" : "globeBtn globeArcsToggleBtn"}
          onClick={() => setShowArcs((s) => !s)}
          title={showArcs ? "Hide country collaborations" : "Show country collaborations"}
          aria-pressed={showArcs}
        >
          <LuWaypoints size={14} />
        </button>
      )}
      {showInstitutions && institutionsFailed && (
        <GlobeFetchNotice onRetry={retryInstitutions} retrying={isRetrying} />
      )}
      {(showInstitutions || (!compact && (!isGlobe || arcsLabel))) && (
        <InstitutionLegend
          compact={compact}
          isGlobe={isGlobe}
          showInstitutions={showInstitutions}
          maxAuthors={legendStats.maxAuthors}
          maxWorks={legendStats.maxWorks}
          maxCountryWorks={countryCounts?.reduce((m, c) => Math.max(m, c.workCount), 0) ?? 0}
          theme={theme}
          arcsLabel={arcsLabel}
        />
      )}
    </div>
  );
}
