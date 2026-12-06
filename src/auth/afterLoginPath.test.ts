import { describe, it, expect } from "vitest";
import { afterLoginPath } from "./afterLoginPath";

describe("afterLoginPath", () => {
  it("returns the page the user was sent away from", () => {
    expect(afterLoginPath({ from: "/paper/W1?tab=x" })).toBe("/paper/W1?tab=x");
  });

  it("falls back to the overview without a remembered page", () => {
    expect(afterLoginPath(null)).toBe("/explore");
    expect(afterLoginPath({})).toBe("/explore");
  });

  it("refuses anything that would leave the app", () => {
    expect(afterLoginPath({ from: "//evil.example/x" })).toBe("/explore");
    expect(afterLoginPath({ from: "https://evil.example" })).toBe("/explore");
    expect(afterLoginPath({ from: 42 })).toBe("/explore");
  });
});
