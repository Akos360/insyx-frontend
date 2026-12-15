export interface ChartMeta {
  id: string;
  title: string;
  // One line under the chart on how to read it, where it's easy to misread.
  note?: string;
}

export const CHART_LIST: ChartMeta[] = [
  // Keep first: it is the Overview default and the fallback for /graph/:chartId.
  {
    id: 'topic-trends',
    title: 'Topic Trends',
    note: "Each topic's share of its year's papers, so years of very different size compare fairly. Last 25 years unless a year range is set.",
  },
  {
    id: 'emerging-topics',
    title: 'Emerging Topics',
    note: 'Growth of a topic’s share of papers: the last 3 complete years against the 5 before. Only topics with 20+ recent papers.',
  },
  { id: 'papers-by-year',     title: 'Papers by Year' },
  { id: 'oa-share-by-year',   title: 'Open Access Share by Year', note: 'Years with fewer than 30 papers are left out: their share is mostly noise.' },
  { id: 'citations-per-paper-by-country', title: 'Citations per Paper by Country' },
  { id: 'citations-by-apc',   title: 'Citations by APC Price' },
  {
    id: 'citations-per-paper-by-year',
    title: 'Citations per Paper by Year',
    note: 'Older papers have had longer to collect citations, so recent years are expected to be lower. Years with fewer than 30 papers are left out.',
  },
  { id: 'papers-by-country',  title: 'Papers by Country' },
  { id: 'papers-by-type',     title: 'Papers by Publication Type' },
  { id: 'citations-per-paper-by-type', title: 'Citations per Paper by Type' },
  // By type, not field: the corpus has one field (Computer Science), so a field chart is one bar.
  { id: 'type-period',        title: 'Publication Type by Period' },
  { id: 'apc-by-publisher',   title: 'Average APC by Journal' },
  {
    id: 'year-vs-citations',
    title: 'Year vs. Citations',
    note: 'Log scale: each dot is one randomly sampled paper.',
  },
  {
    id: 'citations-by-year',
    title: 'Citations by Year Published',
    note: 'Total citations mostly follow how many papers a year has and how long they have had to be cited.',
  },
];

// Text alternative for the chart canvas, which screen readers can't read.
export function chartAriaLabel(meta: ChartMeta): string {
  return meta.note ? `${meta.title} chart. ${meta.note}` : `${meta.title} chart`;
}
