import ReactECharts from 'echarts-for-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BsGrid } from 'react-icons/bs';
import { LuX, LuPlus, LuMinus } from 'react-icons/lu';
import BackLink from '../../components/common/BackLink';
import ChartStatus from '../../components/charts/ChartStatus';
import ChartSelectionContent from '../../components/common/ChartSelectionContent';
import SidebarToggle from '../../components/common/SidebarToggle';
import { getStatsByYear, getWorkFields, SCHOLARLY_HINT } from '../../api/works';
import { CHART_LIST, chartAriaLabel } from '../../charts/chartList';
import { CHART_SERIES, SERIES_FETCH, type StatsSeries } from '../../charts/useWorksStats';
import {
  buildChartOption, makeThemeColors, DEFAULT_PERIODS, formatPeriodLabel,
  encodePeriodsParam, decodePeriodsParam, chartCoverage, type ChartStatsData, type PeriodRange,
} from '../../charts/buildChartOption';
import { interpretChartClick, type ChartSelection, type EChartsClickParams } from '../../charts/chartSelection';
import { useTheme } from '../../theme/useTheme';
import { STATS_STALE_TIME } from '../../lib/queryPersist';
import { useChartFilters, withFilters } from '../../charts/useChartFilters';
import './single-chart-page.css';

const MAX_PERIODS = 12;

const EMPTY_STATS: ChartStatsData = {
  byYear: [], byType: [], byCountry: [], scatter: [], oaByYear: [], typePeriod: [], apc: [], apcCitations: [],
  topicTrends: [], emergingTopics: [],
};

function isValidPeriod(p: PeriodRange): boolean {
  return Number.isInteger(p.from) && Number.isInteger(p.to) && p.from <= p.to && p.from >= 1800 && p.to <= 2200;
}

const SEL_PARAM = 'sel';
const PERIODS_PARAM = 'periods';

function readSelection(params: URLSearchParams): ChartSelection | null {
  const raw = params.get(SEL_PARAM);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ChartSelection;
  } catch {
    return null;
  }
}

export default function SingleChartPage() {
  const { chartId = CHART_LIST[0].id } = useParams<{ chartId: string }>();
  const navigate = useNavigate();
  const { theme } = useTheme();

  const meta = CHART_LIST.find(c => c.id === chartId) ?? CHART_LIST[0];
  const idx  = CHART_LIST.indexOf(meta);

  const [searchParams, setSearchParams] = useSearchParams();
  const [selection, setSelection] = useState<ChartSelection | null>(() => readSelection(searchParams));
  const [filtersOpen, setFiltersOpen] = useState(true);

  function closeSelection() {
    setSelection(null);
    const copy = new URLSearchParams(searchParams);
    copy.delete(SEL_PARAM);
    setSearchParams(copy, { replace: true });
  }

  function openSelectionFullView() {
    if (!selection) return;
    if (selection.kind === 'work') {
      navigate(`/paper/${selection.workId}`);
    } else {
      navigate(`/search?${new URLSearchParams(selection.searchParams)}`);
    }
  }

  // Filters live in the URL (shared with the chart grid), so a filtered view can be reloaded or shared.
  const {
    yearFrom, yearTo, field, oa: oaFilter, scholarly, filters,
    setYearFrom, setYearTo, setField, setOa: setOaFilter, setScholarly, reset: resetFilters, applySelection,
  } = useChartFilters();

  // Only used by 'type-period'. Seeded from ?periods= so a custom split survives reload and sharing.
  const [periods, setPeriods] = useState<PeriodRange[]>(
    () => decodePeriodsParam(searchParams.get(PERIODS_PARAM)) ?? DEFAULT_PERIODS,
  );

  // Invalid entries fall back to the defaults instead of a request the backend would reject.
  // The inputs still show what the user is typing.
  const validPeriods = useMemo(() => periods.filter(isValidPeriod), [periods]);
  const effectivePeriods = validPeriods.length > 0 ? validPeriods : DEFAULT_PERIODS;
  const periodLabels = useMemo(() => effectivePeriods.map(formatPeriodLabel), [effectivePeriods]);
  // Says why the chart ignores what the user typed, instead of a silent fallback.
  const periodsError = validPeriods.length === periods.length
    ? ''
    : `Periods need From ≤ To within 1800–2200; ${validPeriods.length > 0 ? 'invalid ones are ignored' : 'showing the defaults'}.`;
  const periodsParam = useMemo(
    () => (validPeriods.length > 0 ? encodePeriodsParam(validPeriods) : undefined),
    [validPeriods],
  );

  // Defaults stay out of the URL; only a custom (valid) split is written.
  useEffect(() => {
    const value = periodsParam && periodsParam !== encodePeriodsParam(DEFAULT_PERIODS) ? periodsParam : null;
    setSearchParams((prev) => {
      if (prev.get(PERIODS_PARAM) === value) return prev;
      const next = new URLSearchParams(prev);
      if (value) next.set(PERIODS_PARAM, value); else next.delete(PERIODS_PARAM);
      return next;
    }, { replace: true });
  }, [periodsParam, setSearchParams]);

  const yearError = yearFrom !== '' && yearTo !== '' && yearFrom > yearTo ? 'From year is after To year, so no papers match.' : '';

  const { data: fields = [] } = useQuery({ queryKey: ['work-fields'], queryFn: getWorkFields });

  const filterKey = JSON.stringify(filters);

  // Only the shown chart's series is fetched, plus by-year for the paper count below.
  const series = CHART_SERIES[meta.id];
  const isTypePeriodSeries = series === 'typePeriod';
  const chartQuery = useQuery<ChartStatsData[StatsSeries]>({
    queryKey: ['stats', SERIES_FETCH[series].key, filterKey, ...(isTypePeriodSeries ? [periodsParam] : [])],
    queryFn: () => SERIES_FETCH[series].fetch(isTypePeriodSeries ? { ...filters, periods: periodsParam } : filters),
    // Keeps the previous chart while a filter change loads, but not across a different series
    // or period set, whose rows would be drawn with the wrong labels.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === SERIES_FETCH[series].key && prevQuery.queryKey[3] === (isTypePeriodSeries ? periodsParam : undefined)
        ? prev
        : undefined,
    staleTime: STATS_STALE_TIME,
  });
  const { data: byYear = [] } = useQuery({
    queryKey: ['stats', 'by-year', filterKey],
    queryFn: () => getStatsByYear(filters),
    staleTime: STATS_STALE_TIME,
    placeholderData: (prev) => prev,
  });

  // isPending, not isLoading: under PersistQueryClientProvider isLoading is false during the
  // IndexedDB restore, which would flash an empty chart on every hard refresh.
  const isReady = !chartQuery.isPending && !chartQuery.isError;

  const data = useMemo(
    () => ({ ...EMPTY_STATS, byYear, [series]: chartQuery.data ?? [] }) as ChartStatsData,
    [byYear, series, chartQuery.data],
  );

  const coverage = useMemo(() => chartCoverage(chartId, data), [chartId, data]);

  // Only continuous year axes get zoom/LOD; zooming a few category bars isn't meaningful.
  const isZoomable = ['papers-by-year', 'citations-by-year', 'year-vs-citations', 'citations-per-paper-by-year', 'oa-share-by-year', 'topic-trends'].includes(chartId);

  const isTypePeriod = chartId === 'type-period';

  const option = useMemo(() => {
    const ct = makeThemeColors(theme === 'dark');
    const base = buildChartOption(chartId, data, ct, periodLabels) as { grid?: { bottom?: number } };
    if (!isZoomable) return base;
    return {
      ...base,
      grid: { ...base.grid, bottom: (base.grid?.bottom ?? 36) + 26 },
      dataZoom: [
        {
          type: 'inside', xAxisIndex: 0, filterMode: 'none',
          zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: false,
        },
        {
          type: 'slider', xAxisIndex: 0, height: 14, bottom: 6,
          borderColor: 'transparent', backgroundColor: ct.border + '33',
          fillerColor: ct.colors[0] + '40', handleStyle: { color: ct.colors[0] },
          textStyle: { color: ct.muted, fontSize: 9 },
        },
      ],
    };
  }, [chartId, data, theme, isZoomable, periodLabels]);

  const echartsRef = useRef<ReactECharts>(null);

  // Dispatched straight to the chart, no React state, so it never refetches.
  // Clamping the half-width to 50 makes one zoom-out from any depth land on the default 0–100 window.
  function zoomBy(factor: number) {
    const inst = echartsRef.current?.getEchartsInstance();
    if (!inst) return;
    const dz = (inst.getOption() as { dataZoom?: { start?: number; end?: number }[] }).dataZoom?.[0];
    const start = dz?.start ?? 0;
    const end = dz?.end ?? 100;
    const mid = (start + end) / 2;
    const halfWidth = Math.min(50, ((end - start) / 2) * factor);
    inst.dispatchAction({
      type: 'dataZoom',
      start: Math.max(0, mid - halfWidth),
      end: Math.min(100, mid + halfWidth),
    });
  }
  const zoomIn = () => zoomBy(0.7);
  const zoomOut = () => zoomBy(1 / 0.7);

  // echarts-for-react's resize listener is debounced and never fires mid-transition,
  // so without this the chart visibly snaps after the sidebar animation ends.
  function handleFiltersTransitionEnd(e: React.TransitionEvent<HTMLElement>) {
    if (e.target !== e.currentTarget || e.propertyName !== 'width') return;
    echartsRef.current?.getEchartsInstance().resize();
  }

  function handleChartClick(p: EChartsClickParams) {
    const next = interpretChartClick(chartId, p, data);
    if (!next) return;
    setSelection(next);
    const copy = new URLSearchParams(searchParams);
    copy.set(SEL_PARAM, JSON.stringify(next));
    setSearchParams(copy, { replace: true });
  }

  // Prev/next keeps this component mounted, so clear the old chart's selection.
  const prevChart = () => { setSelection(null); navigate(withFilters(`/graph/${CHART_LIST[(idx - 1 + CHART_LIST.length) % CHART_LIST.length].id}`, searchParams)); };
  const nextChart = () => { setSelection(null); navigate(withFilters(`/graph/${CHART_LIST[(idx + 1) % CHART_LIST.length].id}`, searchParams)); };

  return (
    <div className="scPage">
      <div className="scTopBar">
        <BackLink to={withFilters('/graph', searchParams)} label="All Charts" />

        <div className="scChartNav">
          <button className="scNavBtn" onClick={prevChart}>‹</button>
          <span className="scChartTitle">{meta.title}</span>
          <button className="scNavBtn" onClick={nextChart}>›</button>
        </div>

        <Link to={withFilters('/graph', searchParams)} className="scGridBtn" title="Grid view">
          <BsGrid size={14} />
        </Link>
      </div>

      <div className="scBody">
        <div className="scChartArea">
          <div className="scChartCanvas">
          <ChartStatus query={chartQuery} empty={data[series].length === 0}>
            <ReactECharts
              ref={echartsRef}
              key={`${chartId}-${theme}`}
              option={option}
              notMerge
              style={{ width: '100%', height: '100%' }}
              role="img"
              aria-label={chartAriaLabel(meta)}
              onEvents={{ click: handleChartClick }}
            />
          </ChartStatus>
          </div>
          {isZoomable && isReady && (
            <div className="scZoomControls">
              <button className="scZoomBtn" onClick={zoomIn} title="Zoom in" aria-label="Zoom in">
                <LuPlus size={13} />
              </button>
              <button className="scZoomBtn" onClick={zoomOut} title="Zoom out" aria-label="Zoom out">
                <LuMinus size={13} />
              </button>
            </div>
          )}
          <div className="scCount">
            {coverage}
            {meta.note && <div className="scNote">{meta.note}</div>}
          </div>
        </div>

        <div className="scFiltersToggleWrap">
          <SidebarToggle
            open={filtersOpen}
            onToggle={() => setFiltersOpen(o => !o)}
            openTitle="Hide filters"
            closedTitle="Show filters"
          />
        </div>

        <aside
          className={`scFilters${filtersOpen ? '' : ' scFiltersCollapsed'}`}
          onTransitionEnd={handleFiltersTransitionEnd}
        >
          <button
            className="scResetBtn"
            onClick={resetFilters}
          >
            Reset all filters
          </button>

          <div className="scFilterSection">
            <div className="scFilterLabel">Year range</div>
            <div className="scYearRow">
              <input
                type="number"
                className="scYearInput"
                placeholder="From"
                aria-label="From year"
                aria-invalid={yearError !== ''}
                aria-describedby="scYearError"
                value={yearFrom}
                onChange={e => setYearFrom(e.target.value === '' ? '' : Number(e.target.value))}
              />
              <span className="scYearSep">–</span>
              <input
                type="number"
                className="scYearInput"
                placeholder="To"
                aria-label="To year"
                aria-invalid={yearError !== ''}
                aria-describedby="scYearError"
                value={yearTo}
                onChange={e => setYearTo(e.target.value === '' ? '' : Number(e.target.value))}
              />
            </div>
            <p id="scYearError" className="scFieldError" aria-live="polite">{yearError}</p>
          </div>

          {isTypePeriod && (
            <div className="scFilterSection">
              <div className="scFilterLabel">
                Periods
                <button className="scClearBtn" onClick={() => setPeriods(DEFAULT_PERIODS)}>reset</button>
              </div>
              {periods.map((p, i) => (
                <div className="scYearRow" key={i}>
                  <input
                    type="number"
                    className="scYearInput"
                    placeholder="From"
                    aria-label={`Period ${i + 1} from`}
                    aria-invalid={!isValidPeriod(p)}
                    aria-describedby="scPeriodsError"
                    value={Number.isNaN(p.from) ? '' : p.from}
                    onChange={e => {
                      const from = Number(e.target.value);
                      setPeriods(ps => ps.map((pp, pi) => (pi === i ? { ...pp, from } : pp)));
                    }}
                  />
                  <span className="scYearSep">–</span>
                  <input
                    type="number"
                    className="scYearInput"
                    placeholder="To"
                    aria-label={`Period ${i + 1} to`}
                    aria-invalid={!isValidPeriod(p)}
                    aria-describedby="scPeriodsError"
                    value={Number.isNaN(p.to) ? '' : p.to}
                    onChange={e => {
                      const to = Number(e.target.value);
                      setPeriods(ps => ps.map((pp, pi) => (pi === i ? { ...pp, to } : pp)));
                    }}
                  />
                  {periods.length > 1 && (
                    <button
                      className="scClearBtn"
                      aria-label="Remove period"
                      onClick={() => setPeriods(ps => ps.filter((_, pi) => pi !== i))}
                    >
                      <LuX size={11} />
                    </button>
                  )}
                </div>
              ))}
              {periods.length < MAX_PERIODS && (
                <button
                  type="button"
                  className="scResetBtn"
                  onClick={() => {
                    const last = periods[periods.length - 1];
                    const from = last && Number.isInteger(last.to) ? last.to + 1 : 2012;
                    setPeriods(ps => [...ps, { from, to: from + 3 }]);
                  }}
                >
                  + Add period
                </button>
              )}
              <p id="scPeriodsError" className="scFieldError" aria-live="polite">{periodsError}</p>
            </div>
          )}

          <div className="scFilterSection">
            <div className="scFilterLabel">Open access</div>
            {(['all', 'open', 'closed'] as const).map(v => (
              <label key={v} className="scRadioLabel">
                <input
                  type="radio"
                  name="oa"
                  value={v}
                  checked={oaFilter === v}
                  onChange={() => setOaFilter(v)}
                />
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </label>
            ))}
          </div>

          <div className="scFilterSection">
            <div className="scFilterLabel">Record type</div>
            <label className="scRadioLabel" title={SCHOLARLY_HINT}>
              <input type="checkbox" checked={scholarly} onChange={(e) => setScholarly(e.target.checked)} />
              Scholarly works only
            </label>
          </div>

          {fields.length > 0 && (
            <div className="scFilterSection scFilterSectionFields">
              <div className="scFilterLabel">
                Field
                {field && (
                  <button className="scClearBtn" onClick={() => setField('')}>clear</button>
                )}
              </div>
              <select
                className="uiSelectSm"
                aria-label="Field"
                style={{ width: '100%' }}
                value={field}
                onChange={e => setField(e.target.value)}
              >
                <option value="">All fields</option>
                {fields.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
          )}

          {selection && (
            <div className="scFilterSection scSelectionPanel">
              <div className="scFilterLabel">
                Selected
                <button className="scClearBtn" onClick={closeSelection} aria-label="Close">
                  <LuX size={11} />
                </button>
              </div>
              <ChartSelectionContent
                selection={selection}
                onOpenFullView={openSelectionFullView}
                onFilterCharts={(sp) => { setSelection(null); applySelection(sp); }}
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
