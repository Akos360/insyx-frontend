import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LuSearch, LuSlidersHorizontal, LuX, LuBuilding2, LuDownload,
} from 'react-icons/lu';
import { listInstitutions, getInstitutionsByCountry, buildExportInstitutionsCsvUrl, type InstitutionsQuery } from '../../api/works';
import { toggleSort, encodeSorts, decodeSorts, flipPrimaryDir, type SortSpec } from '../../utils/multiSort';
import { parsePageSize } from '../../utils/pageSize';
import { toSearchParams, toFiniteNumber } from '../../utils/urlSync';
import Highlight from '../../components/common/Highlight';
import SortableTh from '../../components/common/SortableTh';
import SortDirButton from '../../components/common/SortDirButton';
import Pagination from '../../components/common/Pagination';
import ErrorState from '../../components/common/ErrorState';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import { useRowSelection } from '../../components/common/useRowSelection';
import AddToResearchButton from '../../components/research/AddToResearchButton';
import '../search/search-page.css';

type SortKey = 'name' | 'worksCount' | 'citedByCount' | 'authorCount' | 'country';

const DEFAULT_PAGE_SIZE = 50;
const SKELETON_ROWS = 8;
// Guards against a crafted/corrupted URL's offset, not a real page count.
const MAX_OFFSET = 10_000_000;

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'worksCount', label: 'Works' },
  { key: 'citedByCount', label: 'Citations' },
  { key: 'authorCount', label: 'Authors' },
  { key: 'name', label: 'Name' },
  { key: 'country', label: 'Country' },
];

const SORT_KEYS = SORT_OPTIONS.map((o) => o.key);

function InstitutionSkeletonRows() {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
        <tr key={i} className="searchTr searchTrSkeleton">
          <td className="searchTd searchTdCheck" />
          <td className="searchTd searchColCompact searchTdCountrySep"><div className="uiSkel" style={{ height: 12, width: 28 }} /></td>
          <td className="searchTd searchTdTitle">
            <div className="uiSkel" style={{ height: 13, width: `${55 + (i % 3) * 10}%` }} />
          </td>
          <td className="searchTd searchTdNum"><div className="uiSkel" style={{ height: 12, width: 28, marginLeft: 'auto' }} /></td>
          <td className="searchTd searchTdNum"><div className="uiSkel" style={{ height: 12, width: 28, marginLeft: 'auto' }} /></td>
          <td className="searchTd searchTdNum"><div className="uiSkel" style={{ height: 12, width: 40, marginLeft: 'auto' }} /></td>
        </tr>
      ))}
    </>
  );
}

export default function InstitutionsPage() {
  const navigate = useNavigate();

  // Read once on mount, so a shared URL reproduces the same view (see SearchPage.tsx).
  const [initialParams, setSearchParams] = useSearchParams();

  const [offset, setOffset] = useState(() => {
    const raw = Math.floor(Number(initialParams.get('offset')));
    return Number.isFinite(raw) && raw > 0 && raw <= MAX_OFFSET ? raw : 0;
  });
  const [pageSize, setPageSize] = useState(() => parsePageSize(initialParams.get('pageSize'), DEFAULT_PAGE_SIZE));

  const [query, setQuery] = useState(() => initialParams.get('search') ?? '');
  const [debouncedQuery, setDebouncedQuery] = useState(() => initialParams.get('search') ?? '');
  const [countries, setCountries] = useState<string[]>([]);
  const [countryFilter, setCountryFilter] = useState(() => initialParams.get('country') ?? '');
  const [minWorks, setMinWorks] = useState(() => initialParams.get('minWorks') ?? '');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(() => Boolean(initialParams.get('minWorks')));
  const [sorts, setSorts] = useState<SortSpec<SortKey>[]>(() =>
    decodeSorts(initialParams.get('sortBy'), initialParams.get('sortDir'), SORT_KEYS, [{ key: 'worksCount', dir: 'desc' }]),
  );

  // Offset resets in the same callback as each filter update: a separate effect would fire
  // one wasted request with the stale offset. Skipped on mount, so a URL-restored offset survives.
  const isFirstQueryRun = useRef(true);
  useEffect(() => {
    if (isFirstQueryRun.current) {
      isFirstQueryRun.current = false;
      return;
    }
    const t = setTimeout(() => { setDebouncedQuery(query); setOffset(0); }, 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    getInstitutionsByCountry()
      .then((rows) => setCountries([...rows.map((r) => r.countryCode)].sort()))
      .catch(() => {});
  }, []);

  // Mirrors state into the URL with replace, so the address bar is always shareable.
  useEffect(() => {
    const isDefaultSort = sorts.length === 1 && sorts[0].key === 'worksCount' && sorts[0].dir === 'desc';
    const { sortBy, sortDir } = encodeSorts(sorts);
    setSearchParams(
      toSearchParams({
        search: debouncedQuery,
        country: countryFilter,
        minWorks,
        sortBy: isDefaultSort ? undefined : sortBy,
        sortDir: isDefaultSort ? undefined : sortDir,
        pageSize: pageSize === DEFAULT_PAGE_SIZE ? undefined : pageSize,
        offset: offset || undefined,
      }),
      { replace: true },
    );
  }, [debouncedQuery, countryFilter, minWorks, sorts, pageSize, offset, setSearchParams]);

  const queryParams: InstitutionsQuery = {
    search: debouncedQuery || undefined,
    country: countryFilter || undefined,
    minWorks: toFiniteNumber(minWorks),
    ...encodeSorts(sorts),
    limit: pageSize,
    offset,
  };
  // isPending (not isLoading) and isPlaceholderData: see SearchPage.tsx.
  const { data, isPending: loading, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['institutions', 'search', queryParams],
    queryFn: () => listInstitutions(queryParams),
    placeholderData: (prev) => prev,
  });
  const items = data?.items ?? [];
  const selection = useRowSelection();
  const pageRows = items.map((i) => ({ id: i.id, label: i.name || i.id }));
  const pageSelected = pageRows.filter((r) => selection.selected.has(r.id)).length;
  const total = data?.total ?? 0;

  function handleSort(key: SortKey, shiftKey: boolean) {
    setOffset(0);
    setSorts((prev) => toggleSort(prev, key, shiftKey));
  }

  function clearMoreFilters() {
    setOffset(0);
    setCountryFilter('');
    setMinWorks('');
  }

  function clearAllFilters() {
    setQuery('');
    clearMoreFilters();
  }

  const moreFiltersActiveCount = [countryFilter, minWorks].filter(Boolean).length;
  const hasAnyFilter = Boolean(query || moreFiltersActiveCount);

  const exportUrl = buildExportInstitutionsCsvUrl({
    search: debouncedQuery || undefined,
    country: countryFilter || undefined,
    minWorks: toFiniteNumber(minWorks),
    ...encodeSorts(sorts),
  });

  return (
    <main className="searchPage">
      <div className="uiCard searchToolbarCard">
        <div className="searchToolbarRow">
          <label className="searchField searchFieldGrow">
            <span className="uiFieldLabel">Search</span>
            <div className="searchInputWrap">
              <LuSearch className="searchInputIcon" aria-hidden="true" />
              <input
                className="uiInput searchInput"
                type="text"
                placeholder="Search by name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </label>

          <label className="searchField">
            <span className="uiFieldLabel">Country</span>
            <select className="uiInput" value={countryFilter} onChange={(e) => { setOffset(0); setCountryFilter(e.target.value); }}>
              <option value="">All countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <label className="searchField">
            <span className="uiFieldLabel">Sort by</span>
            <select
              className="uiInput"
              value={sorts[0].key}
              onChange={(e) => { setOffset(0); setSorts([{ key: e.target.value as SortKey, dir: 'desc' }]); }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </label>
          <SortDirButton dir={sorts[0].dir} onToggle={() => { setOffset(0); setSorts(flipPrimaryDir); }} />

          {sorts.length > 1 && (
            <button
              type="button"
              className="uiBtn uiBtnGhost"
              onClick={() => { setOffset(0); setSorts([sorts[0]]); }}
              title="Keep only the primary sort column"
            >
              <LuX aria-hidden="true" />
              <span>{sorts.length} sort columns</span>
            </button>
          )}

          <button
            type="button"
            className={'uiBtn uiBtnSecondary' + (moreFiltersOpen ? ' uiBtnActive' : '')}
            onClick={() => setMoreFiltersOpen((v) => !v)}
            aria-expanded={moreFiltersOpen}
          >
            <LuSlidersHorizontal aria-hidden="true" />
            <span>More filters{moreFiltersActiveCount > 0 ? ` (${moreFiltersActiveCount})` : ''}</span>
          </button>
        </div>

        {moreFiltersOpen && (
          <div className="searchMoreFilters">
            <label className="searchField">
              <span className="uiFieldLabel">Min works</span>
              <input
                className="uiInput searchYearInput"
                type="number"
                min="0"
                placeholder="e.g. 10"
                value={minWorks}
                onChange={(e) => { setOffset(0); setMinWorks(e.target.value); }}
              />
            </label>

            {moreFiltersActiveCount > 0 && (
              <button type="button" className="uiBtn uiBtnGhost" onClick={clearMoreFilters}>
                <LuX aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}
      </div>

      {selection.selected.size > 0 && (
        <div className="searchSelectionBar">
          <span className="searchSelectionCount">
            {selection.selected.size} institution{selection.selected.size !== 1 ? "s" : ""} selected
          </span>
          <AddToResearchButton
            key={[...selection.selected.keys()].join(",")}
            items={[...selection.selected].map(([refId, label]) => ({ kind: "institution", refId, label }))}
          />
          <button type="button" className="uiBtn uiBtnGhost" onClick={selection.clear}>
            Clear
          </button>
        </div>
      )}

      <section className="uiCard searchResultsCard">
        <div className="uiCardHead">
          <div className="uiCardTitle">
            <span>Institutions</span>
            <span className="uiTag">{total.toLocaleString()} institution{total !== 1 ? 's' : ''}</span>
          </div>
          <a className="uiBtn uiBtnGhost" href={exportUrl} target="_blank" rel="noreferrer">
            <LuDownload aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        </div>

        {(loading || isPlaceholderData) && (
          <div className="uiProgress" role="status" aria-label="Loading institutions">
            <div className="uiProgressBar" />
          </div>
        )}

        <div className="searchTableWrap">
          {isError && <ErrorState message="Couldn't load institutions." onRetry={() => refetch()} retrying={isFetching} />}

          {!isError && !loading && items.length === 0 && (
            <div className="searchEmptyState">
              <LuBuilding2 aria-hidden="true" className="searchEmptyIcon" />
              <p className="searchEmptyTitle">No institutions found</p>
              <p className="searchEmptyText">Try a different search term, or loosen your filters.</p>
              {hasAnyFilter && (
                <button type="button" className="uiBtn uiBtnSecondary" onClick={clearAllFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!isError && (loading || items.length > 0) && (
            <table className={'searchTable' + (isPlaceholderData ? ' searchTableStale' : '')}>
              <thead>
                <tr>
                  <th className="searchTh searchThCheck">
                    <SelectionCheckbox
                      label="Select all institutions on this page"
                      checked={pageRows.length > 0 && pageSelected === pageRows.length}
                      indeterminate={pageSelected > 0 && pageSelected < pageRows.length}
                      disabled={loading}
                      onChange={() => selection.togglePage(pageRows)}
                    />
                  </th>
                  <SortableTh className="searchTh searchColCompact searchThCountry searchThCountrySep" sortKey="country" sorts={sorts} onSort={handleSort}>
                    Country
                  </SortableTh>
                  <SortableTh className="searchTh searchThTitle" sortKey="name" sorts={sorts} onSort={handleSort}>
                    Name
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThCount" sortKey="worksCount" sorts={sorts} onSort={handleSort}>
                    Works
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThCount" sortKey="authorCount" sorts={sorts} onSort={handleSort}>
                    Authors
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThCitations" sortKey="citedByCount" sorts={sorts} onSort={handleSort}>
                    Citations
                  </SortableTh>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <InstitutionSkeletonRows />
                ) : (
                  items.map((i) => (
                    <tr
                      key={i.id}
                      className={`searchTr${selection.selected.has(i.id) ? ' searchTrSelected' : ''}`}
                      onClick={() => navigate(`/institution/${i.id}`)}
                    >
                      <td className="searchTd searchTdCheck" onClick={(e) => e.stopPropagation()}>
                        <SelectionCheckbox
                          label={`Select ${i.name || i.id}`}
                          checked={selection.selected.has(i.id)}
                          onChange={() => selection.toggle(i.id, i.name || i.id)}
                        />
                      </td>
                      <td className="searchTd searchColCompact searchTdCountrySep">
                        {i.countryCode || '—'}
                      </td>
                      <td className="searchTd searchTdTitle">
                        <div className="searchRowTitle">
                          {/* stopPropagation: the row's own click handler would navigate again. */}
                          <Link to={`/institution/${i.id}`} className="searchRowLink" onClick={(e) => e.stopPropagation()}>
                            <Highlight text={i.name} query={debouncedQuery} />
                          </Link>
                        </div>
                      </td>
                      <td className="searchTd searchTdNum mono">{i.workCount.toLocaleString()}</td>
                      <td className="searchTd searchTdNum mono">{(i.authorCount ?? 0).toLocaleString()}</td>
                      <td className="searchTd searchTdNum mono">{i.citationCount.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {!loading && !isError && total > 0 && (
          <Pagination
            offset={offset}
            pageSize={pageSize}
            total={total}
            itemCount={items.length}
            onOffsetChange={setOffset}
            onPageSizeChange={(n) => { setOffset(0); setPageSize(n); }}
          />
        )}
      </section>
    </main>
  );
}
