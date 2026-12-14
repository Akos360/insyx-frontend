import type { ChartStatsData } from "./buildChartOption";

export type ChartSelection =
  | { kind: "work"; workId: string }
  | {
      kind: "category";
      chartId: string;
      label: string;
      count?: number;
      // Query params for the "Open in Full View" link to /search.
      searchParams: Record<string, string>;
    };

// The part of ECharts' click event params we read.
export interface EChartsClickParams {
  componentType?: string;
  seriesType?: string;
  seriesName?: string;
  name?: string;
  value?: unknown;
  data?: unknown;
}

// Null when the clicked chart or element isn't selectable (e.g. a legend click).
export function interpretChartClick(
  chartId: string,
  params: EChartsClickParams,
  data: ChartStatsData,
): ChartSelection | null {
  if (params.componentType && params.componentType !== "series") return null;

  switch (chartId) {
    case "papers-by-field": {
      const field = params.name;
      // The folded "Other (n)" bar is several fields, not one to filter by.
      if (!field || !data.byField.some((f) => f.field === field)) return null;
      const stat = data.byField.find((f) => f.field === field);
      return {
        kind: "category",
        chartId,
        label: `Field: ${field}`,
        count: stat?.paper_count,
        searchParams: { field },
      };
    }

    case "papers-by-year":
    case "citations-by-year": {
      const year = params.name;
      if (!year) return null;
      const stat = data.byYear.find((r) => String(r.publication_year) === year);
      return {
        kind: "category",
        chartId,
        label: `Year: ${year}`,
        count: stat?.paper_count,
        searchParams: { yearFrom: year, yearTo: year },
      };
    }

    case "year-vs-citations": {
      const point = params.data as unknown[] | undefined;
      const workId = point?.[3];
      if (typeof workId !== "string" || !workId) return null;
      return { kind: "work", workId };
    }

    // Type and publisher charts aren't selectable: /search has no such filters yet.

    default:
      return null;
  }
}
