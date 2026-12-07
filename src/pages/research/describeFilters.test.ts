import { describe, it, expect } from "vitest";
import { describeFilters, isEmptyFilters } from "./describeFilters";

describe("research filter helpers", () => {
  it("summarises the pool filters in one line", () => {
    expect(describeFilters({ search: "llm", yearFrom: 2018, is_oa: true })).toBe('"llm" · 2018–… · open access');
    expect(describeFilters({})).toBe("none");
  });

  it("treats undefined and empty-string values as no filter", () => {
    expect(isEmptyFilters(null)).toBe(true);
    expect(isEmptyFilters({ search: "", field: undefined })).toBe(true);
    expect(isEmptyFilters({ yearTo: 2020 })).toBe(false);
  });
});
