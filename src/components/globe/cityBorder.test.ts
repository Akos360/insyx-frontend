import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCityBorder } from "./cityBorder";

const square = { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const fc = (properties: object) => ({ type: "FeatureCollection", features: [{ type: "Feature", geometry: square, properties }] });

function mockFetch(...bodies: object[]) {
  const fetch = vi.fn();
  for (const body of bodies) fetch.mockResolvedValueOnce({ ok: true, json: async () => body });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchCityBorder", () => {
  it("uses the reverse hit when it already is a city", async () => {
    const fetch = mockFetch(fc({ addresstype: "city", name: "Brno" }));
    expect((await fetchCityBorder([16.6, 49.2]))?.properties?.name).toBe("Brno");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("looks up the whole city by name when the reverse hit is a district", async () => {
    const fetch = mockFetch(
      fc({ addresstype: "city_district", name: "Praha 1", address: { city: "Prague", country_code: "cz" } }),
      fc({ addresstype: "city", name: "Prague" }),
    );
    expect((await fetchCityBorder([14.42, 50.09]))?.properties?.name).toBe("Prague");
    expect(String(fetch.mock.calls[1][0])).toContain("/search?city=Prague&countrycodes=cz");
  });
});
