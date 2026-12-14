import { describe, it, expect } from 'vitest';
import { applySelectionParams, filterSearch, withFilters } from './useChartFilters';

describe('chart filter links', () => {
  it('keeps only the filter params, dropping others like sel', () => {
    const params = new URLSearchParams('yearFrom=2015&sel=%7B%7D&oa=open&foo=1&scholarly=true');
    expect(filterSearch(params)).toBe('yearFrom=2015&oa=open&scholarly=true');
  });

  it('adds the filters to a path, or returns the bare path when there are none', () => {
    expect(withFilters('/graph', new URLSearchParams('field=AI&yearTo=2020'))).toBe('/graph?yearTo=2020&field=AI');
    expect(withFilters('/graph', new URLSearchParams('sel=x'))).toBe('/graph');
  });

  it('turns a clicked chart category into filters and drops the selection', () => {
    const prev = new URLSearchParams('field=Old&sel=x&periods=2010-2020');
    expect(applySelectionParams(prev, { yearFrom: '2019', yearTo: '2019' }).toString())
      .toBe('field=Old&periods=2010-2020&yearFrom=2019&yearTo=2019');
    expect(applySelectionParams(prev, { field: 'AI' }).get('field')).toBe('AI');
    expect(applySelectionParams(prev, { is_oa: 'false' }).get('oa')).toBe('closed');
  });
});
