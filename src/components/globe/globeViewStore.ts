const STORAGE_KEY = "app-globe-view";

// Central Europe; shared with MapGlobe's Recenter button so the two never drift apart.
export const DEFAULT_CENTER: [number, number] = [15, 48];

export interface GlobeView {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  isGlobe: boolean;
  showInstitutions: boolean;
  // Optional so older saved views stay valid.
  showArcs?: boolean;
  showCountries?: boolean;
}

function defaultView(compact: boolean): GlobeView {
  return {
    center: DEFAULT_CENTER,
    // Placeholder: MapGlobe replaces it at mount with fitZoomToContainer,
    // since no fixed zoom fits both the preview card and the /globe page.
    zoom: compact ? 1.2 : 1.5,
    // Flat, like Recenter: a tilt pushes the globe down and crops its top.
    pitch: 0,
    bearing: 0,
    isGlobe: true,
    showInstitutions: true,
  };
}

function isGlobeView(value: unknown): value is GlobeView {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.center) && v.center.length === 2 &&
    typeof v.center[0] === "number" && typeof v.center[1] === "number" &&
    typeof v.zoom === "number" &&
    typeof v.pitch === "number" &&
    typeof v.bearing === "number" &&
    typeof v.isGlobe === "boolean" &&
    typeof v.showInstitutions === "boolean"
  );
}

export function loadGlobeView(compact: boolean): GlobeView {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultView(compact);
    const parsed = JSON.parse(raw);
    return isGlobeView(parsed) ? parsed : defaultView(compact);
  } catch {
    return defaultView(compact);
  }
}

export function saveGlobeView(patch: Partial<GlobeView>): void {
  try {
    const next = { ...loadGlobeView(false), ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage disabled, blocked or full: persistence is optional, never fatal.
  }
}
