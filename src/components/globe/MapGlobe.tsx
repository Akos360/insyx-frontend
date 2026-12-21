import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Polygon } from "geojson";
import { MdMyLocation } from "react-icons/md";
import { BsCamera, BsFullscreen, BsFullscreenExit, BsEye, BsEyeSlash } from "react-icons/bs";
import { LuMap, LuWaypoints } from "react-icons/lu";
import { useTheme } from "../../theme/useTheme";
import type { CountryCollaboration, CountryWorkCount } from "../../api/works";
import { loadGlobeView, saveGlobeView, DEFAULT_CENTER } from "./globeViewStore";
import GlobeFetchNotice from "./GlobeFetchNotice";
import {
  countryCollaborationsQuery,
  countryCountsQuery,
  cityBorderQuery,
  institutionCollaboratorsQuery,
  institutionsMapQuery,
} from "./globeQueries";
import { CHOROPLETH_RANGE, choroplethColorExpr } from "./choropleth";
import { syncCityBorder } from "./cityBorder";
import { arcGradientCss, toArcData, type Arc, type ArcDatum } from "./arcs";
import {
  COLOR_GRADIENT_CSS,
  HIT_TEST_LAYER,
  PILLAR_LAYER,
  PILLAR_SOURCE,
  PLINTH_SOURCE,
  PLINTH_WIDTH,
  POINT_SOURCE,
  annotate,
  containsBounds,
  ensureInstitutionLayers,
  padBounds,
  syncInstitutionLayers,
  toFootprintFC,
  toPointFC,
  visibility,
  type AnnotatedInstitutions,
  type Bounds,
  type RankedInstitution,
} from "./institutionLayers";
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

// --- Choropleth: countries shaded by paper count (toggle, both projections) ---

// MapTiler's countries tileset: `level` 0 = country, `iso_a2` matches /works/institutions/by-country.
const COUNTRY_SOURCE_ID = "countries";
const COUNTRY_FILL_LAYER_ID = "country-fill";
const COUNTRY_TILES_URL = `https://api.maptiler.com/tiles/countries/tiles.json?key=${KEY}`;

function syncCountryLayer(map: maplibregl.Map, counts: CountryWorkCount[] | null, theme: "light" | "dark", show: boolean) {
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
  map.setLayoutProperty(COUNTRY_FILL_LAYER_ID, "visibility", show ? "visible" : "none");
}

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

// Explains what color and height encode; the max counts say "big compared to what".
// `compact` (the home-page preview) keeps only the institution scale.
function InstitutionLegend({
  compact,
  isGlobe,
  showInstitutions,
  maxAuthors,
  maxWorks,
  maxCountryWorks,
  showCountries,
  theme,
  arcsLabel,
  arcCountry,
  arcCountryOptions,
  onArcCountry,
}: {
  compact: boolean;
  isGlobe: boolean;
  showInstitutions: boolean;
  maxAuthors: number;
  maxWorks: number;
  maxCountryWorks: number;
  showCountries: boolean;
  theme: "light" | "dark";
  arcsLabel: string | null;
  arcCountry: string;
  arcCountryOptions: string[];
  onArcCountry: (code: string) => void;
}) {
  const [low, high] = CHOROPLETH_RANGE[theme];
  const showCountryScale = !compact && showCountries && maxCountryWorks > 0;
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
              Largest: {maxWorks.toLocaleString()} papers · {maxAuthors.toLocaleString()} authors
            </div>
          )}
        </div>
      )}
      {showCountryScale && (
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
            <span className="globeLegendLine" style={{ background: arcGradientCss(theme) }} />
            <span>{arcsLabel}</span>
          </div>
          <div className="globeLegendHint">thicker line = more shared papers</div>
          {arcCountryOptions.length > 0 && (
            <label className="globeLegendSelect">
              <span>Country</span>
              <select value={arcCountry} onChange={(e) => onArcCountry(e.target.value)}>
                <option value="">All (top {ARC_LIMIT})</option>
                {arcCountryOptions.map((code) => (
                  <option key={code} value={code}>{countryName(code)}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {!compact && (showInstitutions || showCountryScale) && (
        <div className="globeLegendNote">Log scale, so a few very large ones don&apos;t wash out the rest.</div>
      )}
    </div>
  );
}


// Arcs shown at once; more would cross into an unreadable web.
const ARC_LIMIT = 30;

// Rebuild footprints after this much zoom change; between rebuilds only their width is off.
const REBAKE_ZOOM_STEP = 0.15;

// A small box around the cursor, not a single pixel, so small targets are easier to hit.
const HIT_PADDING_PX = 6;

// Globe far out, flat map from zoom 8, where the curve no longer shows. Switched by hand: MapLibre's
// own "globe" blends until zoom 12, pillars get ragged bottoms during that blend, and the deck.gl
// arc overlay only supports plain "globe" or "mercator".
const FLAT_FROM_ZOOM = 8;
function syncProjection(map: maplibregl.Map, isGlobe: boolean) {
  const type = isGlobe && map.getZoom() < FLAT_FROM_ZOOM ? "globe" : "mercator";
  if (map.getProjection()?.type !== type) map.setProjection({ type });
}

const INSTITUTION_SOURCES = [POINT_SOURCE, PILLAR_SOURCE, PLINTH_SOURCE];

// Our layers exist once applyAll has run for the current style. Not isStyleLoaded(): that stays
// false while any tile is loading, so updates made then were silently dropped.
const layersReady = (map: maplibregl.Map) => !!map.getSource(POINT_SOURCE);

function viewBounds(map: maplibregl.Map): Bounds {
  const b = map.getBounds();
  return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
}

// A point's position, or a pillar footprint's center (the mean of its ring).
function featureCenter(f: maplibregl.MapGeoJSONFeature): [number, number] {
  if (f.geometry.type === "Point") return f.geometry.coordinates as [number, number];
  const ring = (f.geometry as Polygon).coordinates[0].slice(0, -1);
  const sum = ring.reduce(([x, y], [lng, lat]) => [x + lng, y + lat], [0, 0]);
  return [sum[0] / ring.length, sum[1] / ring.length];
}

function tooltip(title: string, detail: string): HTMLElement {
  const el = document.createElement("div");
  const t = document.createElement("div");
  t.className = "globePopupTitle";
  t.textContent = title;
  const d = document.createElement("div");
  d.className = "globePopupDetail";
  d.textContent = detail;
  el.append(t, d);
  return el;
}

// --- Component ---

export default function MapGlobe({ compact = false, onInstitutionClick }: MapGlobeProps) {
  const { theme } = useTheme();
  const queryClient = useQueryClient();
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

  const [showCountries, setShowCountries] = useState(!compact && (initialView.showCountries ?? false));
  const showCountriesRef = useRef(showCountries);
  showCountriesRef.current = showCountries;

  // Every institution, loaded once: zooming and rotating never refetch (see institutionLayers.ts).
  const institutionsQuery = useQuery(institutionsMapQuery);
  const institutions = useMemo(
    () => (institutionsQuery.data ? annotate(institutionsQuery.data.features as RankedInstitution[]) : null),
    [institutionsQuery.data],
  );
  const institutionsRef = useRef<AnnotatedInstitutions | null>(institutions);
  institutionsRef.current = institutions;

  // Collaboration arcs: a clicked institution's partners win over the country
  // arcs toggle; clicking empty map clears the institution.
  const [showArcs, setShowArcs] = useState(initialView.showArcs ?? false);
  const [arcCountry, setArcCountry] = useState("");
  const [selectedInst, setSelectedInst] = useState<{ id: string; name: string; coords: [number, number] } | null>(null);
  const [arcs, setArcs] = useState<Arc[]>([]);
  const [arcPairs, setArcPairs] = useState<CountryCollaboration[]>([]);
  const arcDataRef = useRef<ArcDatum[]>([]);
  const hoverArcRef = useRef<number | null>(null);
  const deckRef = useRef<typeof import("./arcLayers") | null>(null);
  const overlayRef = useRef<ReturnType<typeof import("./arcLayers").createArcOverlay> | null>(null);
  // The overlay joins the map once deck.gl has loaded and the institution layers exist (it sits below them).
  const renderArcs = () => {
    const map = mapRef.current;
    const deck = deckRef.current;
    if (!map || !deck || !layersReady(map)) return;
    if (!overlayRef.current) {
      overlayRef.current = deck.createArcOverlay();
      map.addControl(overlayRef.current);
    }
    overlayRef.current.setProps({ layers: [deck.arcLayer(arcDataRef.current, themeRef.current, hoverArcRef.current)] });
  };
  const arcAtPoint = (point: maplibregl.Point) =>
    overlayRef.current && deckRef.current ? deckRef.current.arcAt(overlayRef.current, point.x, point.y) : undefined;

  useEffect(() => {
    saveGlobeView({ showArcs });
  }, [showArcs]);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<Arc[]> => {
      if (selectedInst) {
        const partners = await queryClient.fetchQuery(institutionCollaboratorsQuery(selectedInst.id));
        return partners.map((p) => ({
          from: selectedInst.coords,
          to: p.coordinates,
          paperCount: p.paperCount,
          label: `${selectedInst.name} – ${p.name}`,
        }));
      }
      if (!showArcs) return [];
      const pairs = await queryClient.fetchQuery(countryCollaborationsQuery);
      if (!cancelled) setArcPairs(pairs);
      return pairs
        .filter((p) => !arcCountry || p.a === arcCountry || p.b === arcCountry)
        .slice(0, ARC_LIMIT)
        .map((p) => ({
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
  }, [showArcs, selectedInst, arcCountry, queryClient]);

  useEffect(() => {
    arcDataRef.current = toArcData(arcs);
    hoverArcRef.current = null;
    if (deckRef.current || !arcs.length) {
      renderArcs();
      return;
    }
    import("./arcLayers")
      .then((deck) => {
        deckRef.current = deck;
        renderArcs();
      })
      .catch((err) => console.error("[MapGlobe] arc layer load error", err));
  }, [arcs]);

  const arcCountryOptions = useMemo(
    () =>
      [...new Set(arcPairs.flatMap((p) => [p.a, p.b]))].sort((a, b) => countryName(a).localeCompare(countryName(b))),
    [arcPairs],
  );

  const arcsLabel = selectedInst
    ? arcs.length
      ? `shared papers: ${selectedInst.name} and its top ${arcs.length} partner institutions`
      : `${selectedInst.name}: no co-authoring institutions on the map`
    : showArcs && arcs.length
      ? arcCountry
        ? `${countryName(arcCountry)}: its top ${arcs.length} partner countries`
        : `shared papers between countries (top ${arcs.length})`
      : null;

  // Paper count per country for the choropleth; fetched once (whole dataset, not per view).
  const [countryCounts, setCountryCounts] = useState<CountryWorkCount[] | null>(null);
  const countryCountsRef = useRef(countryCounts);
  countryCountsRef.current = countryCounts;

  // The selected institution's city, outlined once zoomed in (not in the compact preview).
  const { data: cityBorder = null } = useQuery(cityBorderQuery(compact ? undefined : selectedInst?.coords));
  const cityBorderRef = useRef(cityBorder);
  cityBorderRef.current = cityBorder;
  useEffect(() => {
    const map = mapRef.current;
    if (map && layersReady(map)) syncCityBorder(map, cityBorder, themeRef.current);
  }, [cityBorder]);

  useEffect(() => {
    if (!showCountries || countryCounts) return;
    queryClient
      .fetchQuery(countryCountsQuery)
      .then(setCountryCounts)
      .catch((err) => console.error("[MapGlobe] country counts fetch error", err));
  }, [showCountries, countryCounts, queryClient]);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Footprints are geometry baked for one zoom (see toFootprintFC); rebuilt locally, never fetched.
  const bakedRef = useRef<{ zoom: number; bounds: Bounds } | null>(null);

  function bakeFootprints(map: maplibregl.Map, force = false) {
    const data = institutionsRef.current;
    if (!data || !map.getSource(PILLAR_SOURCE)) return;
    const zoom = map.getZoom();
    const view = viewBounds(map);
    const last = bakedRef.current;
    if (!force && last && Math.abs(last.zoom - zoom) < REBAKE_ZOOM_STEP && containsBounds(last.bounds, view)) return;
    const bounds = padBounds(view);
    (map.getSource(PILLAR_SOURCE) as maplibregl.GeoJSONSource).setData(toFootprintFC(data, zoom, bounds));
    (map.getSource(PLINTH_SOURCE) as maplibregl.GeoJSONSource).setData(toFootprintFC(data, zoom, bounds, PLINTH_WIDTH));
    bakedRef.current = { zoom, bounds };
  }

  function loadInstitutionData(map: maplibregl.Map) {
    const data = institutionsRef.current;
    const points = map.getSource(POINT_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (!data || !points) return;
    points.setData(toPointFC(data));
    bakeFootprints(map, true);
  }

  useEffect(() => {
    const map = mapRef.current;
    if (map && layersReady(map)) loadInstitutionData(map);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [institutions]);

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
      // MapTiler and OpenStreetMap require visible attribution.
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true }),
      "top-right",
    );

    const applyAll = () => {
      syncProjection(map, isGlobeRef.current);
      ensureInstitutionLayers(map, themeRef.current);
      renderArcs();
      syncInstitutionLayers(map, isGlobeRef.current, showInstitutionsRef.current);
      emphasizeCountryBorders(map, themeRef.current);
      recolorLightBase(map, themeRef.current);
      syncCountryLayer(map, countryCountsRef.current, themeRef.current, showCountriesRef.current);
      syncCityBorder(map, cityBorderRef.current, themeRef.current);
      loadInstitutionData(map);
    };

    // `load` fires on first full render; `style.load` fires on every setStyle
    // (theme swaps). Custom layers are wiped on setStyle, so we re-add them both times.
    map.once("load",     applyAll);
    map.on("style.load", applyAll);

    map.on("zoom", () => {
      if (layersReady(map)) syncProjection(map, isGlobeRef.current);
    });

    // At most one rebuild per frame while the camera moves.
    let bakeQueued = false;
    map.on("move", () => {
      if (bakeQueued) return;
      bakeQueued = true;
      requestAnimationFrame(() => {
        bakeQueued = false;
        bakeFootprints(map);
      });
    });
    map.on("moveend", () => bakeFootprints(map));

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
    map.on("pitchend", persistCamera);
    map.on("rotateend", persistCamera);

    const hitBox = (point: maplibregl.Point): [maplibregl.PointLike, maplibregl.PointLike] => [
      [point.x - HIT_PADDING_PX, point.y - HIT_PADDING_PX],
      [point.x + HIT_PADDING_PX, point.y + HIT_PADDING_PX],
    ];

    // Faded-out institutions are still in the layer, so they are skipped by their visibility.
    // On the flat map (zoom 8+) pillars hit-test reliably, which also reaches the pillars a cluster
    // spreads away from their shared point; elsewhere the invisible circles are the targets.
    function institutionAt(point: maplibregl.Point): maplibregl.MapGeoJSONFeature | undefined {
      if (!map.getLayer(HIT_TEST_LAYER)) return undefined;
      const zoom = map.getZoom();
      const shown = (f: maplibregl.MapGeoJSONFeature) => visibility(Number(f.properties.rank), zoom) > 0.3;
      if (isGlobeRef.current && zoom >= FLAT_FROM_ZOOM && map.getLayer(PILLAR_LAYER)) {
        const pillar = map.queryRenderedFeatures(point, { layers: [PILLAR_LAYER] }).find(shown);
        if (pillar) return pillar;
      }
      return map.queryRenderedFeatures(hitBox(point), { layers: [HIT_TEST_LAYER] }).find(shown);
    }

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      const f = institutionAt(e.point);
      if (!f) {
        // Clicking an arc keeps the selection; only empty map deselects (and drops its arcs).
        if (!arcAtPoint(e.point)) setSelectedInst(null);
        return;
      }
      const p = f.properties as Record<string, unknown>;
      const coords = featureCenter(f);
      setSelectedInst({ id: String(p.id), name: String(p.name ?? ""), coords });
      onInstClickRef.current?.({
        id:            String(p.id),
        name:          String(p.name ?? ""),
        workCount:     Number(p.workCount ?? 0),
        authorCount:   Number(p.authorCount ?? 0),
        citationCount: Number(p.citationCount ?? 0),
        countryCode:   String(p.countryCode ?? ""),
      });
    });

    // Hover: the institution (or arc) brightens and a tooltip names it.
    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: "globePopup" });
    let hoverInst: number | null = null;

    const setInstHover = (id: number | null) => {
      if (id === hoverInst) return;
      for (const source of INSTITUTION_SOURCES) {
        if (!map.getSource(source)) continue;
        if (hoverInst !== null) map.setFeatureState({ source, id: hoverInst }, { hover: false });
        if (id !== null) map.setFeatureState({ source, id }, { hover: true });
      }
      hoverInst = id;
    };
    const setArcHover = (index: number | null) => {
      if (index === hoverArcRef.current) return;
      hoverArcRef.current = index;
      renderArcs();
    };

    map.on("mousemove", (e: maplibregl.MapMouseEvent) => {
      const inst = institutionAt(e.point);
      const arc = inst ? undefined : arcAtPoint(e.point);
      setInstHover(inst ? Number(inst.id) : null);
      setArcHover(arc ? arc.index : null);
      map.getCanvas().style.cursor = inst ? "pointer" : "";
      if (inst) {
        const p = inst.properties as Record<string, unknown>;
        popup
          .setLngLat(featureCenter(inst))
          .setDOMContent(tooltip(String(p.name ?? ""), `${Number(p.workCount).toLocaleString()} papers · ${Number(p.authorCount).toLocaleString()} authors`))
          .addTo(map);
      } else if (arc) {
        // Follows the cursor: arcs are in the air, so the ground point under it can be far off.
        popup
          .trackPointer()
          .setDOMContent(tooltip(arc.label, `${arc.paperCount.toLocaleString()} shared papers`))
          .addTo(map);
      } else {
        popup.remove();
      }
    });
    map.getCanvas().addEventListener("mouseleave", () => {
      setInstHover(null);
      setArcHover(null);
      popup.remove();
    });

    mapRef.current = map;
    return () => {
      popup.remove();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // A pulsing ring marks the clicked institution.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedInst) return;
    const el = document.createElement("div");
    el.className = "globePulse";
    const marker = new maplibregl.Marker({ element: el }).setLngLat(selectedInst.coords).addTo(map);
    return () => {
      marker.remove();
    };
  }, [selectedInst]);

  // Skip the first run: the map was created with the correct style.
  const themeInitialized = useRef(false);
  useEffect(() => {
    if (!themeInitialized.current) { themeInitialized.current = true; return; }
    mapRef.current?.setStyle(theme === "dark" ? STYLE_DARK : STYLE_LIGHT);
  }, [theme]);

  useEffect(() => {
    saveGlobeView({ isGlobe });
    const map = mapRef.current;
    if (!map || !layersReady(map)) return;
    syncProjection(map, isGlobe);
    syncInstitutionLayers(map, isGlobe, showInstitutionsRef.current);
  }, [isGlobe]);

  useEffect(() => {
    if (!compact) saveGlobeView({ showCountries });
    const map = mapRef.current;
    if (!map || !layersReady(map)) return;
    syncCountryLayer(map, countryCounts, themeRef.current, showCountries);
  }, [countryCounts, showCountries, compact]);

  useEffect(() => {
    saveGlobeView({ showInstitutions });
    const map = mapRef.current;
    if (!map || !layersReady(map)) return;
    syncInstitutionLayers(map, isGlobeRef.current, showInstitutions);
  }, [showInstitutions]);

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
      {/* The canvas itself is opaque to screen readers; this names what it shows (the legend has the encoding). */}
      <div
        ref={containerRef}
        className="mapGlobe"
        role="region"
        aria-label={
          `${isGlobe ? "3D globe" : "2D map"} of ${institutionsQuery.data?.features.length.toLocaleString() ?? ""} research institutions` +
          (selectedInst ? `, ${selectedInst.name} selected` : "") +
          (arcs.length ? `, ${arcs.length} collaboration arcs shown` : "")
        }
      />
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
          className={showCountries ? "globeBtn globeCountriesToggleBtn globeToggleBtnOn" : "globeBtn globeCountriesToggleBtn"}
          onClick={() => setShowCountries((s) => !s)}
          title={showCountries ? "Hide countries by paper count" : "Shade countries by paper count"}
          aria-pressed={showCountries}
        >
          <LuMap size={14} />
        </button>
      )}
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
      {showInstitutions && institutionsQuery.isError && (
        <GlobeFetchNotice onRetry={() => institutionsQuery.refetch()} retrying={institutionsQuery.isFetching} />
      )}
      {(showInstitutions || (!compact && (showCountries || arcsLabel))) && (
        <InstitutionLegend
          compact={compact}
          isGlobe={isGlobe}
          showInstitutions={showInstitutions}
          maxAuthors={institutions?.maxAuthors ?? 0}
          maxWorks={institutions?.maxWorks ?? 0}
          maxCountryWorks={countryCounts?.reduce((m, c) => Math.max(m, c.workCount), 0) ?? 0}
          showCountries={showCountries}
          theme={theme}
          arcsLabel={arcsLabel}
          arcCountry={arcCountry}
          arcCountryOptions={showArcs && !selectedInst ? arcCountryOptions : []}
          onArcCountry={setArcCountry}
        />
      )}
    </div>
  );
}
