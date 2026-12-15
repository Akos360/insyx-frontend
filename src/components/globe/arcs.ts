type Theme = "light" | "dark";
type LngLat = [number, number];

export type Arc = { from: LngLat; to: LngLat; paperCount: number; label: string };
// `weight` is 0..1 on a log scale of the paper count, for width and opacity.
export type ArcDatum = Arc & { weight: number; index: number };

// Start and end colors of the gradient along each arc.
export const ARC_COLORS: Record<Theme, [string, string]> = {
  light: ["#ea580c", "#7c3aed"],
  dark: ["#fbbf24", "#f472b6"],
};

export function toArcData(arcs: Arc[]): ArcDatum[] {
  const max = Math.log1p(arcs.reduce((m, a) => Math.max(m, a.paperCount), 0)) || 1;
  return arcs.map((a, index) => ({ ...a, index, weight: Math.log1p(a.paperCount) / max }));
}

export const arcGradientCss = (theme: Theme) => `linear-gradient(90deg, ${ARC_COLORS[theme][0]}, ${ARC_COLORS[theme][1]})`;
