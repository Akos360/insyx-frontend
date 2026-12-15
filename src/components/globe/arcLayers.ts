import { ArcLayer } from "@deck.gl/layers";
import { MapLibreOverlay } from "@deck.gl/maplibre";

import { ARC_COLORS, type ArcDatum } from "./arcs";

type Theme = "light" | "dark";

const ARC_LAYER = "collab-arcs";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Loaded on demand, as deck.gl is large. Drawn inside the MapLibre map, so arcs rise off the
// ground on the globe and the flat map.
export function createArcOverlay() {
  return new MapLibreOverlay({ interleaved: true, layers: [] });
}

// Below the institution layers (`beforeId`), so institutions stay on top of an arc.
export function arcLayer(data: ArcDatum[], theme: Theme, hovered: number | null) {
  const [from, to] = ARC_COLORS[theme].map(rgb);
  const alpha = (d: ArcDatum) => (d.index === hovered ? 255 : Math.round(255 * (0.35 + 0.55 * d.weight)));
  return new ArcLayer<ArcDatum, { beforeId: string }>({
    id: ARC_LAYER,
    beforeId: "inst-heat",
    data,
    pickable: true,
    greatCircle: true,
    getSourcePosition: (d) => d.from,
    getTargetPosition: (d) => d.to,
    getSourceColor: (d) => [...from, alpha(d)] as [number, number, number, number],
    getTargetColor: (d) => [...to, alpha(d)] as [number, number, number, number],
    getWidth: (d) => (1 + 4 * d.weight) * (d.index === hovered ? 1.6 : 1),
    widthUnits: "pixels",
    // Arc peak as a share of its length: high enough to read as 3D, low enough to stay on screen.
    getHeight: 0.25,
    updateTriggers: { getSourceColor: [theme, hovered], getTargetColor: [theme, hovered], getWidth: hovered },
  });
}

// The arc under a screen point, if any.
export function arcAt(overlay: MapLibreOverlay, x: number, y: number): ArcDatum | undefined {
  return overlay.pickObject({ x, y, radius: 4, layerIds: [ARC_LAYER] })?.object as ArcDatum | undefined;
}
