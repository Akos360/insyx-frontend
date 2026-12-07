// @ts-ignore
import 'echarts-gl';
import ReactECharts from 'echarts-for-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BsArrowsAngleExpand, BsSearch } from 'react-icons/bs';
import ChartStatus from '../../components/charts/ChartStatus';
import ChartSelectionToast from '../../components/common/ChartSelectionToast';
import { useTheme } from '../../theme/useTheme';
import { CHART_LIST } from '../../charts/chartList';
import {
  buildChartOption, makeThemeColors, typePeriodBar3d, DEFAULT_PERIODS, formatPeriodLabel,
  type ChartStatsData,
} from '../../charts/buildChartOption';
import { interpretChartClick, type ChartSelection, type EChartsClickParams } from '../../charts/chartSelection';
import { useWorksStats, CHART_SERIES } from '../../charts/useWorksStats';
import { useChartFilters, withFilters } from '../../charts/useChartFilters';
import { getWorkFields } from '../../api/works';
import './graph-page.css';

const SEL_PARAM = 'sel';

function readSelection(params: URLSearchParams): ChartSelection | null {
  const raw = params.get(SEL_PARAM);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ChartSelection;
  } catch {
    return null;
  }
}

export default function GraphPage() {
  const { theme } = useTheme();
  const chartFilters = useChartFilters();
  const { data, queries } = useWorksStats({ filters: chartFilters.filters });
  const { data: fields = [] } = useQuery({ queryKey: ['work-fields'], queryFn: getWorkFields });
  const [query, setQuery] = useState('');
  const [chartFilter, setChartFilter] = useState('all');

  const [searchParams, setSearchParams] = useSearchParams();
  const [selection, setSelection] = useState<ChartSelection | null>(() => readSelection(searchParams));

  function selectFromChart(chartId: string, params: EChartsClickParams, stats: ChartStatsData) {
    const next = interpretChartClick(chartId, params, stats);
    if (!next) return;
    setSelection(next);
    const copy = new URLSearchParams(searchParams);
    copy.set(SEL_PARAM, JSON.stringify(next));
    setSearchParams(copy, { replace: true });
  }

  function closeSelection() {
    setSelection(null);
    const copy = new URLSearchParams(searchParams);
    copy.delete(SEL_PARAM);
    setSearchParams(copy, { replace: true });
  }

  // Every 2D chart comes from buildChartOption, so a chart added to CHART_LIST
  // shows up here without a second list to keep in sync.
  const optionById = useMemo(() => {
    const ct = makeThemeColors(theme === 'dark');
    const out: Record<string, object> = {};
    for (const c of CHART_LIST) out[c.id] = buildChartOption(c.id, data, ct);
    // Rendered via the echarts-gl import above. Not click-wired (see panels
    // below) — its 3D click params don't map onto the 2D interpretChartClick
    // cases, and publication type isn't a /search filter (yet) anyway. Always
    // the default periods here — editing periods is a SingleChartPage-only
    // (full view) feature.
    out['type-period'] = typePeriodBar3d(data.typePeriod, DEFAULT_PERIODS.map(formatPeriodLabel), ct);
    return out;
  }, [data, theme]);

  const s = { height: '100%', width: '100%' };

  const tallChartIds = new Set(['open-access', 'type-period']);
  // Not click-selectable: publication type and publisher aren't /search
  // filters (yet), and type-period's grid panel is the 3D variant anyway.
  const clickableChartIds = new Set(['papers-by-field', 'papers-by-year', 'citations-by-year', 'year-vs-citations', 'open-access']);
  const panels = CHART_LIST.map((c) => ({
    key: c.id,
    chartId: c.id,
    title: c.title,
    option: optionById[c.id],
    tall: tallChartIds.has(c.id),
  }));

  const visiblePanels = panels.filter(
    (p) =>
      (chartFilter === 'all' || p.chartId === chartFilter) &&
      p.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="graphPage">
      <div className="graphToolbar">
        <div className="graphSearchWrap">
          <BsSearch className="graphSearchIcon" aria-hidden="true" />
          <input
            className="uiInput graphSearchInput"
            type="search"
            placeholder="Search charts…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="graphFilterSelect"
          value={chartFilter}
          onChange={(e) => setChartFilter(e.target.value)}
        >
          <option value="all">All charts</option>
          {CHART_LIST.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>

        <div className="graphFilters" role="group" aria-label="Filter all charts">
          <input
            className="uiInput graphYearInput"
            type="number"
            placeholder="From year"
            aria-label="From year"
            value={chartFilters.yearFrom}
            onChange={(e) => chartFilters.setYearFrom(e.target.value === '' ? '' : Number(e.target.value))}
          />
          <span className="graphYearSep">–</span>
          <input
            className="uiInput graphYearInput"
            type="number"
            placeholder="To year"
            aria-label="To year"
            value={chartFilters.yearTo}
            onChange={(e) => chartFilters.setYearTo(e.target.value === '' ? '' : Number(e.target.value))}
          />
          <select
            className="graphFilterSelect"
            aria-label="Open access"
            value={chartFilters.oa}
            onChange={(e) => chartFilters.setOa(e.target.value as 'all' | 'open' | 'closed')}
          >
            <option value="all">All access</option>
            <option value="open">Open access</option>
            <option value="closed">Closed access</option>
          </select>
          {fields.length > 1 && (
            <select
              className="graphFilterSelect"
              aria-label="Field"
              value={chartFilters.field}
              onChange={(e) => chartFilters.setField(e.target.value)}
            >
              <option value="">All fields</option>
              {fields.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          )}
          {chartFilters.isFiltered && (
            <button type="button" className="graphResetBtn" onClick={chartFilters.reset}>Reset filters</button>
          )}
        </div>
      </div>

      <div className="graphGrid">
        {visiblePanels.length === 0 && (
          <div className="graphEmptyState">No charts match “{query}”.</div>
        )}
        {visiblePanels.map(({ key, chartId, title, option, tall }) => (
          <div key={key} className={`graphPanel${tall ? ' graphPanel--tall' : ''}`}>
            <div className="graphPanelHeader">
              <span>{title}</span>
              <Link to={withFilters(`/graph/${chartId}`, searchParams)} className="graphPanelExpand" title="Open with filters" aria-label={`Open ${title} with filters`}>
                <BsArrowsAngleExpand size={10} />
              </Link>
            </div>
            <div className="graphPanelBody">
              <ChartStatus query={queries[CHART_SERIES[chartId]]} empty={data[CHART_SERIES[chartId]].length === 0}>
                <ReactECharts
                  option={option}
                  style={s}
                  notMerge
                  onEvents={clickableChartIds.has(chartId) ? {
                    click: (p: EChartsClickParams) => selectFromChart(chartId, p, data),
                  } : undefined}
                />
              </ChartStatus>
            </div>
          </div>
        ))}
      </div>

      <ChartSelectionToast
        selection={selection}
        onClose={closeSelection}
        onFilterCharts={(sp) => { setSelection(null); chartFilters.applySelection(sp); }}
      />
    </div>
  );
}
