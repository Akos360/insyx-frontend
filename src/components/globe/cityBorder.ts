import type * as maplibregl from "maplibre-gl";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

type Theme = "light" | "dark";
export type CityBorder = Feature<Polygon | MultiPolygon> | null;

const CITY_SOURCE = "city-border";
const CITY_COLOR: Record<Theme, string> = { light: "#2563eb", dark: "#60a5fa" };
// Shown once the camera is close enough for one city to fill a good part of the view.
const CITY_MINZOOM = 8;

const NOMINATIM = "https://nominatim.openstreetmap.org";
const AREA_PARAMS = "format=geojson&polygon_geojson=1&polygon_threshold=0.0003";
const CITY_TYPES = new Set(["city", "town", "village", "municipality"]);

type NominatimFeature = Feature & {
  properties: { addresstype?: string; address?: { city?: string; town?: string; country_code?: string } };
};

// Nominatim's usage policy allows at most one request per second; each call reserves the next free slot.
const MIN_INTERVAL_MS = 1000;
let nextSlot = 0;

function waitForSlot(): Promise<void> {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + MIN_INTERVAL_MS;
  return at > now ? new Promise((resolve) => setTimeout(resolve, at - now)) : Promise.resolve();
}

async function nominatim(path: string): Promise<NominatimFeature | undefined> {
  await waitForSlot();
  const res = await fetch(`${NOMINATIM}${path}&${AREA_PARAMS}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  return ((await res.json()) as FeatureCollection).features?.[0] as NominatimFeature | undefined;
}

const area = (f: NominatimFeature | undefined): CityBorder =>
  f?.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") ? (f as Feature<Polygon | MultiPolygon>) : null;

// The city or town around a point, from OpenStreetMap's Nominatim. Reverse lookup at city level
// (zoom 10) can land on a district of a big city (e.g. "Praha 1"), so then the city itself is
// looked up by name. At most two requests per selected institution, cached by the caller.
export async function fetchCityBorder([lng, lat]: [number, number]): Promise<CityBorder> {
  const hit = await nominatim(`/reverse?zoom=10&lat=${lat}&lon=${lng}`);
  if (!hit || CITY_TYPES.has(hit.properties.addresstype ?? "")) return area(hit);
  const { city, town, country_code } = hit.properties.address ?? {};
  const name = city ?? town;
  if (!name) return area(hit);
  const country = country_code ? `&countrycodes=${country_code}` : "";
  return area(await nominatim(`/search?city=${encodeURIComponent(name)}${country}&limit=1`)) ?? area(hit);
}

// Below the institution layers, so pillars and labels stay on top.
export function syncCityBorder(map: maplibregl.Map, border: CityBorder, theme: Theme) {
  const data: FeatureCollection = { type: "FeatureCollection", features: border ? [border] : [] };
  const source = map.getSource(CITY_SOURCE) as maplibregl.GeoJSONSource | undefined;
  if (source) {
    source.setData(data);
    return;
  }
  map.addSource(CITY_SOURCE, { type: "geojson", data });
  const before = map.getLayer("inst-heat") ? "inst-heat" : undefined;
  map.addLayer(
    {
      id: "city-fill",
      type: "fill",
      source: CITY_SOURCE,
      minzoom: CITY_MINZOOM,
      paint: { "fill-color": CITY_COLOR[theme], "fill-opacity": 0.07 },
    },
    before,
  );
  map.addLayer(
    {
      id: "city-outline",
      type: "line",
      source: CITY_SOURCE,
      minzoom: CITY_MINZOOM,
      layout: { "line-join": "round" },
      paint: {
        "line-color": CITY_COLOR[theme],
        "line-opacity": 0.85,
        "line-width": ["interpolate", ["linear"], ["zoom"], CITY_MINZOOM, 1.2, 14, 2.5],
        "line-dasharray": [3, 2],
      },
    },
    before,
  );
}
