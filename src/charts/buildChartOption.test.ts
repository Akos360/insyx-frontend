/* eslint-disable @typescript-eslint/no-explicit-any -- assertions dig into untyped ECharts option JSON */
import { describe, it, expect } from 'vitest';
import {
  buildChartOption, makeThemeColors, withOther, MAX_CATEGORY_BARS, CURRENT_YEAR, yearFloor, DEFAULT_PERIODS, formatPeriodLabel,
  encodePeriodsParam, decodePeriodsParam, chartCoverage, type ChartStatsData,
} from './buildChartOption';

const PERIODS = DEFAULT_PERIODS.map(formatPeriodLabel);

const ct = makeThemeColors(false);

const data: ChartStatsData = {
  byYear: [
    { publication_year: 2021, paper_count: 5, avg_citations: 2, total_citations: 10 },
    { publication_year: 2019, paper_count: 3, avg_citations: 4, total_citations: 12 },
    { publication_year: 2020, paper_count: 8, avg_citations: 1, total_citations: 8 },
  ],
  byField: [
    { field: 'Physics', paper_count: 10, avg_citations: 3 },
    { field: 'Biology', paper_count: 20, avg_citations: 5 },
  ],
  byCountry: [
    { country_code: 'US', paper_count: 30, avg_citations: 12, total_citations: 360 },
    { country_code: 'SK', paper_count: 40, avg_citations: 4, total_citations: 160 },
    { country_code: 'CZ', paper_count: 20, avg_citations: 30, total_citations: 600 },
    { country_code: 'XX', paper_count: 3, avg_citations: 50, total_citations: 150 },
  ],
  byType: [
    { type: 'article', paper_count: 30, avg_citations: 4 },
    { type: 'preprint', paper_count: 10, avg_citations: 1 },
  ],
  scatter: [
    { id: 'W1', publication_year: 2020, cited_by_count: 40, title: 'A study' },
    { id: 'W2', publication_year: 2021, cited_by_count: 400, title: 'B study' },
  ],
  oaByYear: [
    { publication_year: 2020, total: 100, oa_count: 40, oa_pct: 40 },
    { publication_year: 2021, total: 100, oa_count: 60, oa_pct: 60 },
    { publication_year: 1990, total: 2, oa_count: 2, oa_pct: 100 },
  ],
  typePeriod: [
    { type: 'article', period_index: 0, paper_count: 5 },
    { type: 'article', period_index: 1, paper_count: 7 },
    { type: 'preprint', period_index: 0, paper_count: 12 },
  ],
  apc: [
    { source_name: 'Nature', paper_count: 5, avg_apc: 11000, oa_pct: 60 },
    { source_name: 'IEEE Access', paper_count: 20, avg_apc: 1800, oa_pct: 100 },
  ],
  apcCitations: [
    { band: '≥ $3,500', band_index: 4, paper_count: 10, avg_citations: 28.04, median_citations: 5 },
    { band: '< $500', band_index: 0, paper_count: 3, avg_citations: 5, median_citations: 2 },
  ],
  topicTrends: [
    { topic: 'NLP', publication_year: 2020, paper_count: 20, year_total: 100 },
    { topic: 'NLP', publication_year: 2021, paper_count: 50, year_total: 200 },
    { topic: 'Vision', publication_year: 2021, paper_count: 10, year_total: 200 },
    { topic: 'Vision', publication_year: 1990, paper_count: 2, year_total: 5 },
  ],
  emergingTopics: [
    {
      topic: 'LLMs', recent: 60, baseline: 5, recent_total: 1000, baseline_total: 500,
      recent_from: 2023, recent_to: 2025, baseline_from: 2018, baseline_to: 2022, growth: 5.04,
    },
  ],
};

describe('buildChartOption', () => {
  it('citations-by-apc: bands in price order, median bars and rounded mean line', () => {
    const option: any = buildChartOption('citations-by-apc', data, ct);
    expect(option.xAxis.data).toEqual(['< $500', '≥ $3,500']);
    expect(option.series[0].data).toEqual([2, 5]);
    expect(option.series[1].data).toEqual([5, 28]);
  });

  it('citations-per-paper-by-year: plots avg_citations by ascending year, without tiny years', () => {
    const big: ChartStatsData = {
      ...data,
      byYear: data.byYear.map((r) => ({ ...r, paper_count: r.paper_count * 10 })).concat(
        { publication_year: 1990, paper_count: 2, avg_citations: 99, total_citations: 198 },
      ),
    };
    const option: any = buildChartOption('citations-per-paper-by-year', big, ct);
    expect(option.xAxis.data).toEqual(['2019', '2020', '2021']);
    expect(option.series[0].data).toEqual([4, 1, 2]);
  });

  it('oa-share-by-year: plots oa_pct on a 0-100 axis', () => {
    const option: any = buildChartOption('oa-share-by-year', data, ct);
    expect(option.xAxis.data).toEqual(['2020', '2021']);
    expect(option.series[0].data).toEqual([40, 60]); // 1990 (2 papers) left out
    expect(option.yAxis.max).toBe(100);
  });

  it('citations-per-paper-by-type: ranks by rate and drops types with too few papers', () => {
    const withSmall: ChartStatsData = {
      ...data,
      byType: [...data.byType, { type: 'dataset', paper_count: 2, avg_citations: 99 }],
    };
    const option: any = buildChartOption('citations-per-paper-by-type', withSmall, ct);
    expect(option.yAxis.data).toEqual(['article', 'preprint']);
    expect(option.series[0].data).toEqual([4, 1]);
  });

  it('papers-by-country: shows country names, most papers first', () => {
    const option: any = buildChartOption('papers-by-country', data, ct);
    expect(option.yAxis.data).toEqual(['Slovakia', 'United States', 'Czechia', 'XX']);
    expect(option.series[0].data).toEqual([40, 30, 20, 3]);
  });

  it('citations-per-paper-by-country: ranks by rate and drops countries under 30 papers', () => {
    const option: any = buildChartOption('citations-per-paper-by-country', data, ct);
    expect(option.yAxis.data).toEqual(['United States', 'Slovakia']);
    expect(option.yAxis.name).toBe('Country');
    expect(option.series[0].data).toEqual([12, 4]);
  });

  it('papers-by-field: sorts fields by paper_count descending', () => {
    const option: any = buildChartOption('papers-by-field', data, ct);
    expect(option.yAxis.data).toEqual(['Biology', 'Physics']);
    expect(option.series[0].data).toEqual([20, 10]);
  });

  it('withOther: folds the smallest categories into one Other bar, losing no papers', () => {
    const rows = Array.from({ length: MAX_CATEGORY_BARS + 3 }, (_, i) => ({ label: `c${i}`, paper_count: 100 - i }));
    const shown = withOther(rows);
    expect(shown).toHaveLength(MAX_CATEGORY_BARS);
    expect(shown[shown.length - 1].label).toBe('Other (4)');
    const sum = (r: { paper_count: number }[]) => r.reduce((s, x) => s + x.paper_count, 0);
    expect(sum(shown)).toBe(sum(rows));
    expect(withOther(rows.slice(0, 3))).toHaveLength(3);
  });

  it('year charts shade the incomplete current year', () => {
    const withNow: ChartStatsData = {
      ...data,
      byYear: [...data.byYear, { publication_year: CURRENT_YEAR, paper_count: 1, avg_citations: 0, total_citations: 0 }],
    };
    const option: any = buildChartOption('papers-by-year', withNow, ct);
    expect(option.series[0].markArea.data).toEqual([[{ xAxis: String(CURRENT_YEAR) }, { xAxis: String(CURRENT_YEAR) }]]);
    expect(buildChartOption('papers-by-year', data, ct)).not.toHaveProperty('series.0.markArea');
  });

  it('topic-trends: plots each topic as a share of its year, skipping tiny years', () => {
    const option: any = buildChartOption('topic-trends', data, ct);
    expect(option.xAxis.data).toEqual(['2020', '2021']); // 1990 has 5 papers
    expect(option.series.map((s: any) => s.name)).toEqual(['NLP', 'Vision']);
    expect(option.series[0].data).toEqual([20, 25]);
    expect(option.series[1].data).toEqual([0, 5]);
  });

  it('yearFloor: 30 papers, or a quarter of the biggest year for a small set', () => {
    expect(yearFloor([5, 200, 100])).toBe(30);
    expect(yearFloor([10, 3, 1])).toBe(3);
    expect(yearFloor([])).toBe(0);
  });

  it('emerging-topics: one bar per topic at its growth, on a log axis from 1x', () => {
    const option: any = buildChartOption('emerging-topics', data, ct);
    expect(option.yAxis.data).toEqual(['LLMs']);
    expect(option.series[0].data).toEqual([5]);
    expect(option.xAxis.type).toBe('log');
    expect(option.xAxis.min).toBe(1);
    expect(option.xAxis.name).toBe('Share growth, 2023–2025 vs 2018–2022');
  });

  it('papers-by-year: sorts years ascending', () => {
    const option: any = buildChartOption('papers-by-year', data, ct);
    expect(option.xAxis.data).toEqual(['2019', '2020', '2021']);
    expect(option.series[0].data).toEqual([3, 8, 5]);
  });

  it('oa-share-by-year: marks the all-years share', () => {
    const option: any = buildChartOption('oa-share-by-year', data, ct);
    expect(option.series[0].markLine.data).toEqual([{ yAxis: 50.5 }]);
  });

  it('citations-by-year: sorts years ascending and plots total_citations', () => {
    const option: any = buildChartOption('citations-by-year', data, ct);
    expect(option.xAxis.data).toEqual(['2019', '2020', '2021']);
    expect(option.series[0].data).toEqual([12, 8, 10]);
  });

  it('year-vs-citations: keeps id and real year per point, leaves out uncited papers', () => {
    const withZero: ChartStatsData = {
      ...data,
      scatter: [...data.scatter, { id: 'W3', publication_year: 2021, cited_by_count: 0, title: 'C' }],
    };
    const option: any = buildChartOption('year-vs-citations', withZero, ct);
    expect(option.yAxis.type).toBe('log');
    expect(option.series[0].data.map((d: any) => [d[1], d[3], d[4]])).toEqual([
      [40, 'W1', 2020],
      [400, 'W2', 2021],
    ]);
    for (const d of option.series[0].data) expect(Math.abs(d[0] - d[4])).toBeLessThanOrEqual(0.3);
  });

  it('papers-by-type: sorts types by paper_count descending', () => {
    const option: any = buildChartOption('papers-by-type', data, ct);
    expect(option.yAxis.data).toEqual(['article', 'preprint']);
    expect(option.series[0].data).toEqual([30, 10]);
  });

  it('type-period: stacks paper_count per type across the fixed PERIODS axis', () => {
    const option: any = buildChartOption('type-period', data, ct);
    expect(option.xAxis.data).toEqual([...PERIODS]);
    const article = option.series.find((s: any) => s.name === 'article');
    const preprint = option.series.find((s: any) => s.name === 'preprint');
    expect(article.data).toEqual([5, 7, 0]);
    expect(preprint.data).toEqual([12, 0, 0]);
  });

  it('type-period: folds types past the 8 palette slots into one Other series', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ type: `t${i}`, period_index: 0, paper_count: 100 - i }));
    const option: any = buildChartOption('type-period', { ...data, typePeriod: many }, ct);
    expect(option.series).toHaveLength(8);
    expect(option.series[7].name).toBe('Other (3)');
    expect(option.series[7].data[0]).toBe(93 + 92 + 91);
  });

  it('type-period: respects caller-supplied period labels instead of the default', () => {
    const option: any = buildChartOption('type-period', data, ct, ['Before 2016', '2016 on']);
    expect(option.xAxis.data).toEqual(['Before 2016', '2016 on']);
  });

  it('apc-by-publisher: sorts journals by APC, split into mostly open / mostly closed', () => {
    const withClosed: ChartStatsData = {
      ...data,
      apc: [...data.apc, { source_name: 'Closed J', paper_count: 9, avg_apc: 3000, oa_pct: 10 }],
    };
    const option: any = buildChartOption('apc-by-publisher', withClosed, ct);
    expect(option.yAxis.data).toEqual(['Nature', 'Closed J', 'IEEE Access']);
    expect(option.series[0].data).toEqual([11000, null, 1800]);
    expect(option.series[1].data).toEqual([null, 3000, null]);
  });

  it('falls back to papers-by-field for an unknown chartId', () => {
    const fallback: any = buildChartOption('not-a-real-chart', data, ct);
    const explicit: any = buildChartOption('papers-by-field', data, ct);
    // JSON drops the tooltip formatter, a fresh closure per call.
    expect(JSON.stringify(fallback)).toBe(JSON.stringify(explicit));
  });
});

describe('buildChartOption — axis names', () => {
  const cases: [string, string, string][] = [
    ['papers-by-field', 'Papers', 'Field'],
    ['papers-by-type', 'Papers', 'Type'],
    ['papers-by-year', 'Year', 'Papers'],
    ['citations-by-year', 'Year', 'Citations'],
    ['year-vs-citations', 'Year', 'Citations'],
    ['type-period', 'Period', 'Papers'],
    ['apc-by-publisher', 'Avg. APC (USD)', 'Journal'],
    ['topic-trends', 'Year', 'Share of papers (%)'],
    ['citations-by-apc', 'APC (USD)', 'Citations per paper'],
  ];

  it.each(cases)('%s has both axes named ("%s" / "%s")', (chartId, xName, yName) => {
    const option: any = buildChartOption(chartId, data, ct);
    expect(option.xAxis.name).toBe(xName);
    expect(option.yAxis.name).toBe(yName);
  });
});

describe('period helpers', () => {
  it('formatPeriodLabel renders an en-dash range', () => {
    expect(formatPeriodLabel({ from: 2012, to: 2015 })).toBe('2012–2015');
  });

  it('encodePeriodsParam produces the "YYYY-YYYY,..." shape ChartFilterDto expects', () => {
    expect(encodePeriodsParam(DEFAULT_PERIODS)).toBe('2012-2015,2016-2019,2020-2023');
  });
});

describe('makeThemeColors', () => {
  it('returns distinct palettes for dark and light mode', () => {
    const dark = makeThemeColors(true);
    const light = makeThemeColors(false);
    expect(dark.text).not.toBe(light.text);
    expect(dark.colors).not.toEqual(light.colors);
  });

  it('decodePeriodsParam round-trips encodePeriodsParam and rejects junk', () => {
    expect(decodePeriodsParam(encodePeriodsParam(DEFAULT_PERIODS))).toEqual(DEFAULT_PERIODS);
    expect(decodePeriodsParam(null)).toBeNull();
    expect(decodePeriodsParam('2019-2015')).toBeNull();
    expect(decodePeriodsParam('2012-2015,abc')).toBeNull();
  });
});

describe('chartCoverage', () => {
  it('counts only what each chart covers', () => {
    expect(chartCoverage('citations-by-apc', data)).toBe('13 papers with APC data');
    expect(chartCoverage('apc-by-publisher', data)).toBe('25 papers from the publishers shown');
    expect(chartCoverage('year-vs-citations', data)).toBe('random sample of 2 papers (0 uncited not shown on the log scale)');
    expect(chartCoverage('emerging-topics', data)).toBe('1,500 papers with a primary topic in 2018–2025');
  });
});
