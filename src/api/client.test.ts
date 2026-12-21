import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./client";
import { SESSION_EXPIRED_EVENT } from "../auth/afterLoginPath";

// Fake transport: each test decides the status per URL; non-2xx rejects like axios's own adapters.
let statusFor: (url: string, attempt: number) => number;
const calls: string[] = [];

function adapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const url = config.url ?? "";
  calls.push(url);
  const status = statusFor(url, calls.filter((u) => u === url).length);
  const response = { data: { url }, status, statusText: "", headers: {}, config };
  return status < 400
    ? Promise.resolve(response)
    : Promise.reject(new AxiosError(`HTTP ${status}`, undefined, config, null, response));
}

describe("api client 401 handling", () => {
  const originalAdapter = api.defaults.adapter;
  beforeEach(() => {
    calls.length = 0;
    api.defaults.adapter = adapter;
  });
  afterEach(() => {
    api.defaults.adapter = originalAdapter;
  });

  it("refreshes once on a 401, then retries the original request", async () => {
    statusFor = (url, attempt) => (url === "/works/a" && attempt === 1 ? 401 : 200);
    const res = await api.get("/works/a");
    expect(res.data).toEqual({ url: "/works/a" });
    expect(calls).toEqual(["/works/a", "/auth/refresh", "/works/a"]);
  });

  it("shares one refresh between concurrent 401s", async () => {
    statusFor = (url, attempt) => (url !== "/auth/refresh" && attempt === 1 ? 401 : 200);
    await Promise.all([api.get("/a"), api.get("/b"), api.get("/c")]);
    expect(calls.filter((u) => u === "/auth/refresh")).toHaveLength(1);
    expect(calls.filter((u) => u !== "/auth/refresh").sort()).toEqual(["/a", "/a", "/b", "/b", "/c", "/c"]);
  });

  it("fires session-expired and rejects with the original error when the refresh fails", async () => {
    statusFor = () => 401;
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    try {
      await expect(api.get("/works/a")).rejects.toMatchObject({ response: { status: 401 }, config: { url: "/works/a" } });
      expect(expired).toHaveBeenCalledTimes(1);
      // The refresh's own 401 must not trigger another refresh.
      expect(calls).toEqual(["/works/a", "/auth/refresh"]);
    } finally {
      window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
    }
  });

  it("does not refresh again when the retried request is still 401", async () => {
    statusFor = (url) => (url === "/auth/refresh" ? 200 : 401);
    await expect(api.get("/works/a")).rejects.toMatchObject({ response: { status: 401 } });
    expect(calls).toEqual(["/works/a", "/auth/refresh", "/works/a"]);
  });

  it("passes a 401 from login straight through", async () => {
    statusFor = () => 401;
    await expect(api.post("/auth/login", {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(calls).toEqual(["/auth/login"]);
  });

  it("passes non-401 errors through untouched", async () => {
    statusFor = () => 500;
    await expect(api.get("/works/a")).rejects.toMatchObject({ response: { status: 500 } });
    expect(calls).toEqual(["/works/a"]);
  });
});
