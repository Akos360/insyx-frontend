import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCityBorder } from "./cityBorder";

const square = { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const fc = (properties: object) => ({ type: "FeatureCollection", features: [{ type: "Feature", geometry: square, properties }] });

// Records when each request went out, to check the 1 request/second limit.
const sentAt: number[] = [];

function mockFetch(...bodies: object[]) {
  const fetch = vi.fn();
  for (const body of bodies) {
    fetch.mockImplementationOnce(async () => {
      sentAt.push(Date.now());
      return { ok: true, json: async () => body };
    });
  }
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// Fake timers skip the throttle's waits instead of sleeping through them.
async function settle<T>(promise: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync();
  return promise;
}

beforeEach(() => {
  vi.useFakeTimers();
  sentAt.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchCityBorder", () => {
  it("uses the reverse hit when it already is a city", async () => {
    const fetch = mockFetch(fc({ addresstype: "city", name: "Brno" }));
    expect((await settle(fetchCityBorder([16.6, 49.2])))?.properties?.name).toBe("Brno");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("looks up the whole city by name when the reverse hit is a district", async () => {
    const fetch = mockFetch(
      fc({ addresstype: "city_district", name: "Praha 1", address: { city: "Prague", country_code: "cz" } }),
      fc({ addresstype: "city", name: "Prague" }),
    );
    expect((await settle(fetchCityBorder([14.42, 50.09])))?.properties?.name).toBe("Prague");
    expect(String(fetch.mock.calls[1][0])).toContain("/search?city=Prague&countrycodes=cz");
  });

  it("sends at most one Nominatim request per second", async () => {
    mockFetch(fc({ addresstype: "city", name: "A" }), fc({ addresstype: "city", name: "B" }), fc({ addresstype: "city", name: "C" }));
    await settle(Promise.all([fetchCityBorder([1, 1]), fetchCityBorder([2, 2]), fetchCityBorder([3, 3])]));
    expect(sentAt).toHaveLength(3);
    expect(sentAt[1] - sentAt[0]).toBeGreaterThanOrEqual(1000);
    expect(sentAt[2] - sentAt[1]).toBeGreaterThanOrEqual(1000);
  });
});
