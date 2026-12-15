// ECharts options from stats aggregated server-side: the corpus is never fetched client-side, so this scales with any size.

export interface ThemeColors {
  text: string;
  muted: string;
  border: string;
  colors: string[];
  // Categorical hues in a fixed, palette-validated order. series[0] is the single-series color.
  series: string[];
  // Single-hue sequential ramp [low, high] for magnitude; low still visible on the surface.
  sequential: [string, string];
}

export interface YearStat {
  publication_year: number;
  paper_count: number;
  avg_citations: number;
  total_citations: number;
}

export interface TypeStat {
  type: string;
  paper_count: number;
  avg_citations: number;
}

export interface CountryStat {
  country_code: string;
  paper_count: number;
  avg_citations: number;
  total_citations: number;
}

export interface ApcStat {
  source_name: string;
  paper_count: number;
  avg_apc: number;
  oa_pct: number;
}

export interface ApcCitationStat {
  band: string;
  band_index: number;
  paper_count: number;
  avg_citations: number;
  median_citations: number;
}

export interface ScatterPoint {
  id: string;
  publication_year: number;
  cited_by_count: number;
  title: string;
}

export interface OaYearStat {
  publication_year: number;
  total: number;
  oa_count: number;
  oa_pct: number;
}

export interface TypePeriodStat {
  type: string;
  period_index: number;
  paper_count: number;
}

export interface TopicYearStat {
  topic: string;
  publication_year: number;
  paper_count: number;
  // All papers with a primary topic that year, for the share.
  year_total: number;
}

export interface EmergingTopicStat {
  topic: string;
  recent: number;
  baseline: number;
  recent_total: number;
  baseline_total: number;
  recent_from: number;
  recent_to: number;
  baseline_from: number;
  baseline_to: number;
  growth: number;
}

export interface ChartStatsData {
  byYear: YearStat[];
  byType: TypeStat[];
  byCountry: CountryStat[];
  scatter: ScatterPoint[];
  oaByYear: OaYearStat[];
  typePeriod: TypePeriodStat[];
  apc: ApcStat[];
  apcCitations: ApcCitationStat[];
  topicTrends: TopicYearStat[];
  emergingTopics: EmergingTopicStat[];
}

function axisBase(ct: ThemeColors) {
  return {
    axisLine:  { lineStyle: { color: ct.border } },
    axisLabel: { color: ct.muted },
    splitLine: { lineStyle: { color: ct.border } },
    axisTick:  { show: false },
  };
}

const K = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v));

function nameStyle(ct: ThemeColors) {
  return { nameTextStyle: { color: ct.muted } };
}

// The running year (and any later, mistyped one) has only part of its papers,
// so year charts shade it instead of letting it read as a drop.
export const CURRENT_YEAR = new Date().getFullYear();

// Smaller years give a share or rate too noisy to plot (one paper = 10% of a 10-paper year).
const MIN_YEAR_PAPERS_FOR_SHARE = 30;

// Shrinks for small sets (a research pool may peak at 10 papers a year) to a
// quarter of the biggest year, so the main years still show.
export function yearFloor(counts: number[]): number {
  return Math.min(MIN_YEAR_PAPERS_FOR_SHARE, Math.ceil(Math.max(0, ...counts) / 4));
}

function incompleteYearsArea(years: number[], ct: ThemeColors): object {
  const partial = years.filter((y) => y >= CURRENT_YEAR);
  if (partial.length === 0) return {};
  return {
    markArea: {
      silent: true,
      itemStyle: { color: ct.border, opacity: 0.35 },
      label: { color: ct.muted, fontSize: 10, position: 'insideTop', formatter: 'incomplete' },
      data: [[{ xAxis: String(partial[0]) }, { xAxis: String(partial[partial.length - 1]) }]],
    },
  };
}

// Left gutter fits the category labels, capped so long names truncate.
function labelGutter(labels: string[]): number {
  const longest = labels.reduce((m, l) => Math.max(m, l.length), 0);
  return Math.min(190, Math.max(48, Math.round(longest * 7) + 16));
}

interface HBarRow { label: string; value: number; tip: string }

// Category bars run horizontally (long names stay readable) in one color:
// the bar length is the value, so a color per bar would encode nothing.
function horizontalBar(rows: HBarRow[], valueName: string, categoryName: string, ct: ThemeColors, valueAxis: object = {}): object {
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  const gutter = labelGutter(rows.map((r) => r.label));
  return {
    backgroundColor: 'transparent',
    grid: { left: gutter, right: 32, top: 32, bottom: 44 },
    xAxis: {
      type: 'value', name: valueName, nameLocation: 'middle', nameGap: 28, ...ax, ...ns,
      axisLabel: { color: ct.muted, formatter: K }, ...valueAxis,
    },
    yAxis: {
      type: 'category', name: categoryName, inverse: true, nameLocation: 'start',
      data: rows.map((r) => r.label), ...ax, ...ns,
      axisLabel: { ...ax.axisLabel, width: gutter - 14, overflow: 'truncate', interval: 0 },
      splitLine: { show: false },
    },
    series: [{
      type: 'bar',
      data: rows.map((r) => r.value),
      itemStyle: { color: ct.series[0], borderRadius: [0, 4, 4, 0] },
      barMaxWidth: 22,
    }],
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: AxisTooltipParam | AxisTooltipParam[]) => rows[(Array.isArray(params) ? params[0] : params).dataIndex].tip,
    },
  };
}

export const MAX_CATEGORY_BARS = 12;

// Shows every category: past MAX_CATEGORY_BARS the smallest fold into one
// "Other" bar, so a growing corpus still fits and no paper drops out of the chart.
export function withOther(rows: { label: string; paper_count: number }[]): { label: string; paper_count: number }[] {
  const sorted = [...rows].sort((a, b) => b.paper_count - a.paper_count);
  if (sorted.length <= MAX_CATEGORY_BARS) return sorted;
  const rest = sorted.slice(MAX_CATEGORY_BARS - 1);
  return [
    ...sorted.slice(0, MAX_CATEGORY_BARS - 1),
    { label: `Other (${rest.length})`, paper_count: rest.reduce((sum, r) => sum + r.paper_count, 0) },
  ];
}

function categoryPaperCountBar(rows: { label: string; paper_count: number }[], categoryName: string, ct: ThemeColors): object {
  const shown = withOther(rows.map((r) => ({ label: r.label, paper_count: Number(r.paper_count) })));
  return horizontalBar(
    shown.map((r) => ({ label: r.label, value: r.paper_count, tip: `${r.label}<br/>${r.paper_count.toLocaleString()} papers` })),
    'Papers', categoryName, ct,
  );
}

// Field has a single value in this corpus, so type is the informative category for now.
function papersByType(byType: TypeStat[], ct: ThemeColors): object {
  return categoryPaperCountBar(byType.map((t) => ({ label: t.type, paper_count: t.paper_count })), 'Type', ct);
}

function papersByYear(byYear: YearStat[], ct: ThemeColors): object {
  const sorted = [...byYear].sort((a, b) => a.publication_year - b.publication_year);
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 40, right: 28, top: 40, bottom: 36 },
    xAxis: { type: 'category', name: 'Year', data: sorted.map((r) => String(r.publication_year)), ...ax, ...ns },
    yAxis: { type: 'value', name: 'Papers', ...ax, ...ns, minInterval: 1 },
    series: [{
      type: 'bar',
      data: sorted.map((r) => r.paper_count),
      itemStyle: { color: ct.series[0], borderRadius: [2, 2, 0, 0] },
      barMaxWidth: 32,
      ...incompleteYearsArea(sorted.map((r) => r.publication_year), ct),
    }],
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${Number(v).toLocaleString()} papers` },
  };
}

function citationsByYear(byYear: YearStat[], ct: ThemeColors): object {
  const sorted = [...byYear].sort((a, b) => a.publication_year - b.publication_year);
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 60, right: 28, top: 40, bottom: 36 },
    xAxis: { type: 'category', name: 'Year', data: sorted.map((r) => String(r.publication_year)), ...ax, ...ns },
    yAxis: { type: 'value', name: 'Citations', ...ax, ...ns, axisLabel: { color: ct.muted, formatter: K } },
    series: [{
      type: 'line',
      data: sorted.map((r) => r.total_citations),
      smooth: true,
      symbol: 'circle',
      symbolSize: 5,
      lineStyle: { color: ct.series[0], width: 2 },
      itemStyle: { color: ct.series[0] },
      ...incompleteYearsArea(sorted.map((r) => r.publication_year), ct),
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: ct.series[0] + '55' },
            { offset: 1, color: ct.series[0] + '00' },
          ],
        },
      },
    }],
    // Full number with separators, like the other tooltips; the axis abbreviates with K.
    tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${Number(v).toLocaleString()} citations` },
  };
}

// Log axis: citations are heavy-tailed and a linear one flattens most papers. Log can't
// show 0, so uncited papers are left out (chartCoverage says how many). Same-year points
// are jittered sideways so they don't stack into one column.
function yearVsCitations(scatter: ScatterPoint[], ct: ThemeColors): object {
  const data = scatter
    .filter((p) => p.cited_by_count > 0)
    .map((p, i) => [p.publication_year + (((i * 0.618) % 1) - 0.5) * 0.6, p.cited_by_count, p.title, p.id, p.publication_year]);
  const ax = axisBase(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 60, right: 16, top: 36, bottom: 36 },
    xAxis: {
      type: 'value',
      name: 'Year',
      min: (v: { min: number }) => Math.floor(v.min) - 1,
      max: (v: { max: number }) => Math.ceil(v.max) + 1,
      ...ax,
      axisLabel: { color: ct.muted, formatter: (v: number) => String(v) },
      nameTextStyle: { color: ct.muted },
    },
    yAxis: {
      type: 'log',
      name: 'Citations',
      ...ax,
      axisLabel: { color: ct.muted, formatter: K },
      nameTextStyle: { color: ct.muted },
    },
    series: [{
      type: 'scatter',
      data,
      symbolSize: 7,
      itemStyle: { color: ct.series[0], opacity: 0.55 },
    }],
    tooltip: { formatter: (p: { data: [number, number, string, string, number] }) => `${p.data[2]}<br/>${p.data[4]} · ${Number(p.data[1]).toLocaleString()} citations` },
  };
}

// Rates instead of counts, so years of very different size compare fairly. Citations per
// paper falling toward recent years is expected (less time to be cited), not a quality signal.
function yearLine(years: number[], values: number[], yName: string, ct: ThemeColors, color: string, extraYAxis: object = {}, extraSeries: object = {}): object {
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 52, right: 28, top: 40, bottom: 36 },
    xAxis: { type: 'category', name: 'Year', data: years.map(String), ...ax, ...ns },
    yAxis: { type: 'value', name: yName, ...ax, ...ns, ...extraYAxis },
    series: [{
      type: 'line',
      data: values,
      smooth: true,
      symbol: 'circle',
      symbolSize: 5,
      lineStyle: { color, width: 2 },
      itemStyle: { color },
      ...incompleteYearsArea(years, ct),
      ...extraSeries,
    }],
    tooltip: { trigger: 'axis' },
  };
}

function citationsPerPaperByYear(byYear: YearStat[], ct: ThemeColors): object {
  const floor = yearFloor(byYear.map((r) => Number(r.paper_count)));
  const sorted = byYear
    .filter((r) => Number(r.paper_count) >= floor)
    .sort((a, b) => a.publication_year - b.publication_year);
  return yearLine(
    sorted.map((r) => r.publication_year),
    sorted.map((r) => Math.round(Number(r.avg_citations) * 10) / 10),
    'Citations per paper', ct, ct.series[0],
  );
}

function overallOaPct(oaByYear: OaYearStat[]): number {
  const total = oaByYear.reduce((s, r) => s + Number(r.total), 0);
  const open = oaByYear.reduce((s, r) => s + Number(r.oa_count), 0);
  return total === 0 ? 0 : Math.round((1000 * open) / total) / 10;
}

// The dashed line is the all-years share.
function oaShareByYear(oaByYear: OaYearStat[], ct: ThemeColors): object {
  const floor = yearFloor(oaByYear.map((r) => Number(r.total)));
  const sorted = oaByYear
    .filter((r) => Number(r.total) >= floor)
    .sort((a, b) => a.publication_year - b.publication_year);
  const overall = overallOaPct(oaByYear);
  return yearLine(
    sorted.map((r) => r.publication_year),
    sorted.map((r) => Number(r.oa_pct)),
    'Open access (%)', ct, ct.series[0],
    { min: 0, max: 100 },
    {
      markLine: {
        silent: true,
        symbol: 'none',
        lineStyle: { color: ct.muted, type: 'dashed' },
        label: { color: ct.muted, formatter: `all years: ${overall}%`, position: 'insideStartTop' },
        data: [{ yAxis: overall }],
      },
    },
  );
}

// Few-paper types give a noisy average (one highly cited dataset would top the chart).
const MIN_PAPERS_FOR_RATE = 10;
// Higher for countries: a country with a handful of papers ranks on one or two highly cited ones.
const MIN_PAPERS_FOR_COUNTRY_RATE = 30;

function citationsPerPaperByType(byType: TypeStat[], ct: ThemeColors): object {
  return citationsPerPaperByCategory(byType.map((t) => ({ ...t, label: t.type })), 'Type', ct, MIN_PAPERS_FOR_RATE);
}

// Country names in the reader's language, from the ISO code ("US" -> "United States").
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
export function countryName(code: string): string {
  try {
    return countryNames.of(code) ?? code;
  } catch {
    return code;
  }
}

function papersByCountry(byCountry: CountryStat[], ct: ThemeColors): object {
  return categoryPaperCountBar(
    byCountry.map((c) => ({ label: countryName(c.country_code), paper_count: Number(c.paper_count) })),
    'Country',
    ct,
  );
}

function citationsPerPaperByCountry(byCountry: CountryStat[], ct: ThemeColors): object {
  return citationsPerPaperByCategory(
    byCountry.map((c) => ({ ...c, label: countryName(c.country_code) })),
    'Country',
    ct,
    MIN_PAPERS_FOR_COUNTRY_RATE,
  );
}

function citationsPerPaperByCategory(
  categories: { label: string; paper_count: number; avg_citations: number }[],
  categoryName: string,
  ct: ThemeColors,
  minPapers: number,
): object {
  const rows = categories
    .filter((t) => Number(t.paper_count) >= minPapers)
    .map((t) => ({ label: t.label, value: Math.round(Number(t.avg_citations) * 10) / 10, papers: Number(t.paper_count) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_CATEGORY_BARS);
  return horizontalBar(
    rows.map((r) => ({ ...r, tip: `${r.label}<br/>${r.value} citations per paper · ${r.papers.toLocaleString()} papers` })),
    'Citations per paper', categoryName, ct,
  );
}

export type PeriodRange = { from: number; to: number };

// Mirrors the backend's default when no `periods` param is sent. Keep in sync.
export const DEFAULT_PERIODS: PeriodRange[] = [
  { from: 2012, to: 2015 },
  { from: 2016, to: 2019 },
  { from: 2020, to: 2023 },
];

export function formatPeriodLabel(p: PeriodRange): string {
  return `${p.from}–${p.to}`;
}

// "YYYY-YYYY,YYYY-YYYY,...", the shape the backend's `periods` param expects.
export function encodePeriodsParam(periods: PeriodRange[]): string {
  return periods.map((p) => `${p.from}-${p.to}`).join(',');
}

// Null when the param is missing or any part is malformed.
export function decodePeriodsParam(raw: string | null): PeriodRange[] | null {
  if (!raw) return null;
  const out: PeriodRange[] = [];
  for (const part of raw.split(',')) {
    const m = /^(\d{4})-(\d{4})$/.exec(part);
    if (!m || Number(m[1]) > Number(m[2])) return null;
    out.push({ from: Number(m[1]), to: Number(m[2]) });
  }
  return out.length > 0 ? out : null;
}

function typePeriod(rows: TypePeriodStat[], periodLabels: string[], ct: ThemeColors): object {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.type, (totals.get(r.type) ?? 0) + Number(r.paper_count));
  const ranked = [...totals].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  // At most 8 series (the categorical palette): past that, the smallest fold into a gray "Other".
  const own = ranked.length > ct.series.length ? ranked.slice(0, ct.series.length - 1) : ranked;
  const rest = new Set(ranked.slice(own.length));
  const papers = (keep: (type: string) => boolean, periodIndex: number) =>
    rows.filter((r) => keep(r.type) && r.period_index === periodIndex).reduce((sum, r) => sum + Number(r.paper_count), 0);
  const groups = [
    ...own.map((t, i) => ({ name: t, color: ct.series[i], keep: (type: string) => type === t })),
    ...(rest.size > 0 ? [{ name: `Other (${rest.size})`, color: ct.muted, keep: (type: string) => rest.has(type) }] : []),
  ];

  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 44, right: 28, top: 40, bottom: 80 },
    legend: { bottom: 0, textStyle: { color: ct.muted }, itemHeight: 10, itemWidth: 14 },
    xAxis: { type: 'category', name: 'Period', data: periodLabels, ...ax, ...ns },
    yAxis: { type: 'value', name: 'Papers', ...ax, ...ns },
    series: groups.map((g) => ({
      type: 'bar',
      name: g.name,
      stack: 'type',
      data: periodLabels.map((_, periodIndex) => papers(g.keep, periodIndex)),
      itemStyle: { color: g.color },
    })),
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  };
}

// Only ~6% of works carry APC data. Open-access share shades each bar on a one-hue ramp,
// explained by the visualMap bar, instead of a hard open/closed cutoff.
function apcByPublisher(rows: ApcStat[], ct: ThemeColors): object {
  const sorted = [...rows].sort((a, b) => b.avg_apc - a.avg_apc);
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  const gutter = labelGutter(sorted.map((r) => r.source_name));
  return {
    backgroundColor: 'transparent',
    grid: { left: gutter, right: 32, top: 40, bottom: 44 },
    visualMap: {
      type: 'continuous', dimension: 2, min: 0, max: 100, calculable: false,
      orient: 'horizontal', top: 4, right: 32, itemWidth: 10, itemHeight: 90,
      text: ['100% open access', '0%'], textStyle: { color: ct.muted },
      inRange: { color: ct.sequential },
    },
    xAxis: {
      type: 'value', name: 'Avg. APC (USD)', nameLocation: 'middle', nameGap: 28, ...ax, ...ns,
      axisLabel: { color: ct.muted, formatter: K },
    },
    yAxis: {
      type: 'category', name: 'Journal', inverse: true, nameLocation: 'start',
      data: sorted.map((r) => r.source_name), ...ax, ...ns,
      axisLabel: { ...ax.axisLabel, width: gutter - 14, overflow: 'truncate', interval: 0 },
      splitLine: { show: false },
    },
    series: [{
      type: 'bar',
      encode: { x: 0, y: 1 },
      data: sorted.map((r) => [Math.round(r.avg_apc), r.source_name, Number(r.oa_pct)]),
      itemStyle: { borderRadius: [0, 4, 4, 0] },
      barMaxWidth: 22,
    }],
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: AxisTooltipParam | AxisTooltipParam[]) => {
        const p = Array.isArray(params) ? params[0] : params;
        const r = sorted[p.dataIndex];
        return `${r.source_name}<br/>$${Math.round(r.avg_apc).toLocaleString()} avg APC · ${r.oa_pct}% open access · ${r.paper_count} papers`;
      },
    },
  };
}

// Median as bars, mean as a line: the gap shows how much a few highly cited papers
// pull each band's mean up.
function citationsByApcBand(rows: ApcCitationStat[], ct: ThemeColors): object {
  const sorted = [...rows].sort((a, b) => a.band_index - b.band_index);
  const ax = axisBase(ct);
  return {
    backgroundColor: 'transparent',
    grid: { left: 60, right: 28, top: 48, bottom: 50 },
    legend: { top: 8, textStyle: { color: ct.muted } },
    xAxis: { type: 'category', name: 'APC (USD)', nameLocation: 'middle', nameGap: 30, data: sorted.map((r) => r.band), ...ax, nameTextStyle: { color: ct.muted } },
    yAxis: { type: 'value', name: 'Citations per paper', nameTextStyle: { color: ct.muted }, ...ax },
    series: [
      {
        name: 'Median',
        type: 'bar',
        data: sorted.map((r) => r.median_citations),
        itemStyle: { color: ct.series[0], borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 48,
      },
      {
        name: 'Mean',
        type: 'line',
        data: sorted.map((r) => Math.round(r.avg_citations * 10) / 10),
        itemStyle: { color: ct.series[1] },
        lineStyle: { color: ct.series[1], width: 2 },
      },
    ],
    tooltip: {
      trigger: 'axis',
      formatter: (params: AxisTooltipParam | AxisTooltipParam[]) => {
        const p = Array.isArray(params) ? params[0] : params;
        const r = sorted[p.dataIndex];
        return `APC ${r.band}<br/>median ${r.median_citations} · mean ${r.avg_citations.toFixed(1)} citations · ${r.paper_count.toLocaleString()} papers`;
      },
    },
  };
}

// Shares, not counts: years differ hugely in size, and counts would just repeat that.
function topicTrends(rows: TopicYearStat[], ct: ThemeColors): object {
  const totals = new Map<number, number>();
  for (const r of rows) totals.set(Number(r.publication_year), Number(r.year_total));
  const floor = yearFloor([...totals.values()]);
  const years = [...totals].filter(([, t]) => t >= floor).map(([y]) => y).sort((a, b) => a - b);
  const size = new Map<string, number>();
  for (const r of rows) size.set(r.topic, (size.get(r.topic) ?? 0) + Number(r.paper_count));
  const topics = [...size].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, ct.series.length);
  const count = new Map(rows.map((r) => [`${r.topic}|${r.publication_year}`, Number(r.paper_count)]));
  const ax = axisBase(ct);
  const ns = nameStyle(ct);
  return {
    backgroundColor: 'transparent',
    // Legend on top: the full view puts its zoom slider along the bottom.
    grid: { left: 52, right: 28, top: 72, bottom: 36 },
    legend: { type: 'scroll', top: 0, left: 0, right: 40, textStyle: { color: ct.muted }, itemHeight: 10, itemWidth: 14, pageTextStyle: { color: ct.muted } },
    xAxis: { type: 'category', name: 'Year', data: years.map(String), boundaryGap: false, ...ax, ...ns },
    yAxis: { type: 'value', name: 'Share of papers (%)', ...ax, ...ns },
    series: topics.map((topic, i) => ({
      type: 'line',
      name: topic,
      data: years.map((y) => Math.round((1000 * (count.get(`${topic}|${y}`) ?? 0)) / (totals.get(y) ?? 1)) / 10),
      showSymbol: false,
      lineStyle: { width: 2, color: ct.series[i] },
      itemStyle: { color: ct.series[i] },
      emphasis: { focus: 'series' },
    })),
    tooltip: {
      trigger: 'axis',
      order: 'valueDesc',
      valueFormatter: (v: number) => `${v}%`,
    },
  };
}

// Log axis from 1x: bar length is the growth itself, and one runaway topic doesn't flatten the rest.
function emergingTopics(rows: EmergingTopicStat[], ct: ThemeColors): object {
  const first = rows[0];
  const recent = first ? `${first.recent_from}–${first.recent_to}` : '';
  const base = first ? `${first.baseline_from}–${first.baseline_to}` : '';
  const pct = (n: number, total: number) => (Math.round((1000 * Number(n)) / Math.max(1, Number(total))) / 10).toString();
  const bars = rows.map((r) => {
    const g = Math.round(Number(r.growth) * 10) / 10;
    return {
      label: r.topic,
      value: g,
      tip: `${r.topic}<br/>${pct(r.recent, r.recent_total)}% of papers in ${recent} vs ${pct(r.baseline, r.baseline_total)}% in ${base} (×${g})`
        + `<br/>${Number(r.recent).toLocaleString()} vs ${Number(r.baseline).toLocaleString()} papers`,
    };
  });
  return horizontalBar(bars, first ? `Share growth, ${recent} vs ${base}` : 'Share growth', 'Topic', ct, {
    type: 'log', logBase: 2, min: 1,
    axisLabel: { color: ct.muted, formatter: (v: number) => `×${v}` },
  });
}

// The part of ECharts' axis-tooltip params these formatters read.
type AxisTooltipParam = { dataIndex: number };

export function buildChartOption(
  chartId: string,
  data: ChartStatsData,
  ct: ThemeColors,
  periodLabels: string[] = DEFAULT_PERIODS.map(formatPeriodLabel),
): object {
  switch (chartId) {
    case 'papers-by-type':    return papersByType(data.byType, ct);
    case 'papers-by-year':    return papersByYear(data.byYear, ct);
    case 'citations-by-year': return citationsByYear(data.byYear, ct);
    case 'year-vs-citations': return yearVsCitations(data.scatter, ct);
    case 'type-period':       return typePeriod(data.typePeriod, periodLabels, ct);
    case 'apc-by-publisher':  return apcByPublisher(data.apc, ct);
    case 'citations-by-apc':  return citationsByApcBand(data.apcCitations, ct);
    case 'citations-per-paper-by-year': return citationsPerPaperByYear(data.byYear, ct);
    case 'citations-per-paper-by-type': return citationsPerPaperByType(data.byType, ct);
    case 'papers-by-country': return papersByCountry(data.byCountry, ct);
    case 'citations-per-paper-by-country': return citationsPerPaperByCountry(data.byCountry, ct);
    case 'oa-share-by-year':  return oaShareByYear(data.oaByYear, ct);
    case 'topic-trends':      return topicTrends(data.topicTrends, ct);
    case 'emerging-topics':   return emergingTopics(data.emergingTopics, ct);
    // Same fallback as SingleChartPage's CHART_LIST[0].
    default:                  return topicTrends(data.topicTrends, ct);
  }
}

export function makeThemeColors(isDark: boolean): ThemeColors {
  return {
    text:   isDark ? '#ecf6ff' : '#161925',
    muted:  isDark ? '#9db5ca' : '#406e8e',
    border: isDark ? '#29415f' : '#bfd0e0',
    colors: isDark
      ? ['#cbf7ed', '#8ea8c3', '#6aaccc', '#406e8e', '#4a7fa8']
      : ['#23395b', '#406e8e', '#6aaccc', '#8ea8c3', '#9db5ca'],
    // Validated categorical order: light passes on white (legend and tooltips give contrast
    // relief), dark passes on the #141A21 panel.
    series: isDark
      ? ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
      : ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    // Blue ramp of series[0]; on dark the high end is the lighter step.
    sequential: isDark ? ['#1757ac', '#cce3fd'] : ['#84b9f3', '#0e3d7e'],
  };
}

// Papers one chart covers, for its caption. Most cover the filtered corpus, but APC charts
// see only works with APC data, the publisher chart its top publishers, the scatter a sample.
export function chartCoverage(chartId: string, data: ChartStatsData): string {
  const sum = (rows: { paper_count: number }[]) => rows.reduce((s, r) => s + Number(r.paper_count), 0);
  switch (chartId) {
    case 'citations-by-apc':  return `${sum(data.apcCitations).toLocaleString()} papers with APC data`;
    case 'apc-by-publisher':  return `${sum(data.apc).toLocaleString()} papers from the publishers shown`;
    case 'papers-by-country':
    case 'citations-per-paper-by-country':
      return `${sum(data.byYear).toLocaleString()} papers (a paper counts for every country of its authors' institutions)`;
    case 'year-vs-citations': {
      const uncited = data.scatter.filter((p) => p.cited_by_count <= 0).length;
      return `random sample of ${data.scatter.length.toLocaleString()} papers (${uncited.toLocaleString()} uncited not shown on the log scale)`;
    }
    case 'topic-trends': {
      const years = new Map(data.topicTrends.map((r) => [r.publication_year, Number(r.year_total)]));
      return `${[...years.values()].reduce((s, n) => s + n, 0).toLocaleString()} papers with a primary topic, ${CURRENT_YEAR} and later left out`;
    }
    case 'emerging-topics': {
      const r = data.emergingTopics[0];
      return r ? `${(Number(r.recent_total) + Number(r.baseline_total)).toLocaleString()} papers with a primary topic in ${r.baseline_from}–${r.recent_to}` : '';
    }
    default:                  return `${sum(data.byYear).toLocaleString()} papers`;
  }
}
