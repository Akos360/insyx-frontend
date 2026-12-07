import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, Point } from "geojson";
import type { PoolInstitution } from "../../api/research";
import { useTheme } from "../../theme/useTheme";

// Same worker setup and basemaps as MapGlobe (see the comments there).
maplibregl.setWorkerUrl(`${import.meta.env.BASE_URL}vendor/maplibre/maplibre-gl-worker.mjs`);
const KEY = import.meta.env.VITE_MAPTILER_KEY as string;
const STYLE_LIGHT = `https://api.maptiler.com/maps/dataviz-light/style.json?key=${KEY}`;
const STYLE_DARK = `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${KEY}`;

const SOURCE = "research-institutions";

function toGeoJson(rows: PoolInstitution[]): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: rows.map((r) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [r.longitude, r.latitude] },
      properties: {
        id: r.id,
        name: r.name ?? r.id,
        papers: r.paper_count,
        citations: r.cited_by_count,
        // Citations per paper drives colour; log so one star paper doesn't wash out the rest.
        impact: Math.log1p(r.paper_count > 0 ? r.cited_by_count / r.paper_count : 0),
        saved: r.saved ? 1 : 0,
      },
    })),
  };
}

/**
 * The research pool on a globe: one circle per institution behind the pool's
 * papers. Size = papers in the pool, colour = citations per paper (log), a
 * thick ring = an institution saved to the research. Click opens it.
 */
export default function ResearchMap({ rows }: { rows: PoolInstitution[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const { theme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: theme === "dark" ? STYLE_DARK : STYLE_LIGHT,
      center: [15, 30],
      zoom: 1.2,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    const maxPapers = () => Math.max(1, ...rowsRef.current.map((r) => r.paper_count));
    const apply = () => {
      map.setProjection({ type: "globe" });
      if (map.getSource(SOURCE)) return;
      map.addSource(SOURCE, { type: "geojson", data: toGeoJson(rowsRef.current) });
      map.addLayer({
        id: "research-inst",
        type: "circle",
        source: SOURCE,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "papers"]], 0, 4, Math.sqrt(maxPapers()), 22],
          "circle-color": ["interpolate", ["linear"], ["get", "impact"], 0, "#9db5ca", 2, "#6aaccc", 4, "#2F6FE0", 6, "#23395b"],
          "circle-opacity": 0.8,
          "circle-stroke-color": ["case", ["==", ["get", "saved"], 1], "#F0A030", "#ffffff"],
          "circle-stroke-width": ["case", ["==", ["get", "saved"], 1], 3, 1],
        },
      });
    };
    map.on("style.load", apply);

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
    map.on("mousemove", "research-inst", (e) => {
      map.getCanvas().style.cursor = "pointer";
      const p = e.features?.[0]?.properties as { name: string; papers: number; citations: number } | undefined;
      if (!p) return;
      popup
        .setLngLat(e.lngLat)
        .setText(`${p.name}: ${p.papers} papers in this research, ${Number(p.citations).toLocaleString()} citations`)
        .addTo(map);
    });
    map.on("mouseleave", "research-inst", () => {
      map.getCanvas().style.cursor = "";
      popup.remove();
    });
    map.on("click", "research-inst", (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) navigate(`/institution/${id}`);
    });

    return () => {
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
    // Theme swaps rebuild the map; rows are pushed by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  useEffect(() => {
    const src = mapRef.current?.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
    src?.setData(toGeoJson(rows));
  }, [rows]);

  return <div ref={containerRef} className="researchMap" role="region" aria-label="Map of the research's institutions" />;
}
