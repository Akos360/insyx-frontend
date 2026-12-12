import type { CountryWorkCount } from "../../api/works";

// Teal, not blue: the light basemap's water is blue (see recolorLightBase).
// Light-to-dark in light theme, dark-to-bright in dark theme, so "more"
// always means "more contrast against the page".
export const CHOROPLETH_RANGE: Record<"light" | "dark", [string, string]> = {
  light: ["#ccfbf1", "#115e59"],
  dark: ["#134e4a", "#5eead4"],
};

export function mixHex(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, "0")).join("");
}

/** MapLibre `match` expression: ISO code -> color on a log scale of paper counts. */
export function choroplethColorExpr(counts: CountryWorkCount[], theme: "light" | "dark"): unknown {
  const [low, high] = CHOROPLETH_RANGE[theme];
  const max = Math.log1p(counts.reduce((m, c) => Math.max(m, c.workCount), 0));
  const pairs = counts
    .filter((c) => c.workCount > 0)
    .flatMap((c) => [c.countryCode, mixHex(low, high, max > 0 ? Math.log1p(c.workCount) / max : 0)]);
  if (pairs.length === 0) return "rgba(0,0,0,0)";
  return ["match", ["get", "iso_a2"], ...pairs, "rgba(0,0,0,0)"];
}
