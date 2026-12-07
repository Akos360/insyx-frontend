import { describe, it, expect } from "vitest";
import { buildBibTeXFile } from "./bibtex";

const paper = { title: "Graph nets", authors: "Ada Lovelace", publication_year: 2020, source_name: null, doi: null, oa_url: null };

describe("buildBibTeXFile", () => {
  it("keeps keys unique when authors and years repeat", () => {
    const bib = buildBibTeXFile([paper, { ...paper, title: "More graph nets" }, { ...paper, title: "Third" }]);
    expect(bib).toContain("@article{Lovelace2020,");
    expect(bib).toContain("@article{Lovelace2020a,");
    expect(bib).toContain("@article{Lovelace2020b,");
  });

  it("tolerates a missing year", () => {
    expect(buildBibTeXFile([{ ...paper, publication_year: null }])).toContain("@article{Lovelace,");
  });
});
