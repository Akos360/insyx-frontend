import ReactECharts from 'echarts-for-react';
import { useMemo, useState } from 'react';
import { BsChevronLeft, BsChevronRight } from 'react-icons/bs';
import { CHART_LIST, chartAriaLabel } from '../../charts/chartList';
import { buildChartOption, makeThemeColors } from '../../charts/buildChartOption';
import { useWorksStats, CHART_SERIES } from '../../charts/useWorksStats';
import { useTheme } from '../../theme/useTheme';
import ChartStatus from './ChartStatus';

export default function GraphPreview() {
  const { theme } = useTheme();
  const [idx, setIdx] = useState(0);
  const { data, queries } = useWorksStats();
  const series = CHART_SERIES[CHART_LIST[idx].id];

  const options = useMemo(() => {
    const ct = makeThemeColors(theme === 'dark');
    return CHART_LIST.map(c => ({
      ...(buildChartOption(c.id, data, ct) as object),
      animation: false,
    }));
  }, [data, theme]);

  const prev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIdx(i => (i - 1 + CHART_LIST.length) % CHART_LIST.length);
  };
  const next = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIdx(i => (i + 1) % CHART_LIST.length);
  };

  return (
    <>
      <div className="graphPreviewBar">
        <button className="graphPreviewArrow" onClick={prev} aria-label="Previous chart">
          <BsChevronLeft size={11} />
        </button>
        <span className="graphPreviewTitle">{CHART_LIST[idx].title}</span>
        <button className="graphPreviewArrow" onClick={next} aria-label="Next chart">
          <BsChevronRight size={11} />
        </button>
      </div>

      <div style={{ position: 'absolute', inset: '28px 0 0 0', width: '100%', height: 'calc(100% - 28px)' }}>
        <ChartStatus query={queries[series]} empty={data[series].length === 0}>
          <ReactECharts
            key={idx}
            option={options[idx]}
            notMerge
            style={{ width: '100%', height: '100%' }}
            role="img"
            aria-label={chartAriaLabel(CHART_LIST[idx])}
          />
        </ChartStatus>
      </div>
    </>
  );
}
