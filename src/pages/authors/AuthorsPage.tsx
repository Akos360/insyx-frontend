import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LuSearch, LuSlidersHorizontal, LuX, LuUserX, LuUser, LuDownload,
} from 'react-icons/lu';
import { searchAuthors, getAuthorCountries, buildExportAuthorsCsvUrl, type AuthorsQuery } from '../../api/works';
import { humanizeAuthors } from '../../utils/authorNames';
import { toggleSort, encodeSorts, decodeSorts, type SortSpec } from '../../utils/multiSort';
import { parsePageSize } from '../../utils/pageSize';
import { toSearchParams, toFiniteNumber } from '../../utils/urlSync';
import Highlight from '../../components/common/Highlight';
import SortableTh from '../../components/common/SortableTh';
import Pagination from '../../components/common/Pagination';
import ErrorState from '../../components/common/ErrorState';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import { useRowSelection } from '../../components/common/useRowSelection';
import AddToResearchButton from '../../components/research/AddToResearchButton';
import '../search/search-page.css';

type SortKey = 'displayName' | 'worksCount' | 'citedByCount' | 'country' | 'hIndex';

const DEFAULT_PAGE_SIZE = 50;
const SKELETON_ROWS = 8;
// Guards against a crafted/corrupted URL's offset, not a real page count.
const MAX_OFFSET = 10_000_000;

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'worksCount', label: 'Papers' },
  { key: 'citedByCount', label: 'Citations' },
  { key: 'hIndex', label: 'h-index' },
  { key: 'displayName', label: 'Name' },
  { key: 'country', label: 'Country' },
];

const SORT_KEYS = SORT_OPTIONS.map((o) => o.key);

function AuthorSkeletonRows() {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
        <tr key={i} className="searchTr searchTrSkeleton">
          <td className="searchTd searchTdCheck" />
          <td className="searchTd searchColCompact searchTdCountrySep"><div className="uiSkel" style={{ height: 12, width: 28 }} /></td>
          <td className="searchTd searchTdTitle">
            <div className="authorsNameCell">
              <span className="uiSkel" style={{ width: 26, height: 26, borderRadius: 999, flexShrink: 0 }} />
              <div className="uiSkel" style={{ height: 13, width: `${45 + (i % 3) * 10}%` }} />
            </div>
          </td>
          <td className="searchTd searchTdNum"><div className="uiSkel" style={{ height: 12, width: 28, marginLeft: 'auto' }} /></td>
          <td className="searchTd searchTdNum"><div className="uiSkel" style={{ height: 12, width: 40, marginLeft: 'auto' }} /></td>
          <td className="searchTd searchTdNum searchTdHIndex"><div className="uiSkel" style={{ height: 12, width: 20, marginLeft: 'auto' }} /></td>
        </tr>
      ))}
    </>
  );
}

export default function AuthorsPage() {
  const navigate = useNavigate();

  // Read once on mount, then kept in sync by the effect below — a
  // copied/bookmarked URL reproduces the exact same filtered, sorted,
  // paginated view. See SearchPage.tsx for the same pattern.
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
  const [hasOrcidOnly, setHasOrcidOnly] = useState(() => initialParams.get('hasOrcid') === 'true');
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(() =>
    Boolean(initialParams.get('minWorks') || initialParams.get('hasOrcid')),
  );
  const [sorts, setSorts] = useState<SortSpec<SortKey>[]>(() =>
    decodeSorts(initialParams.get('sortBy'), initialParams.get('sortDir'), SORT_KEYS, [{ key: 'worksCount', dir: 'desc' }]),
  );


  // Offset reset lives in the SAME callback as each filter's own state
  // update (here, and in every filter's onChange below) rather than a
  // separate effect watching all the filter deps — a separate effect
  // commits one render later, firing one wasted request with the new
  // filter but the stale offset before the follow-up effect catches up.
  // Skipped on the very first run: debouncedQuery/offset are already
  // consistent from their own URL-restoring initializers, and firing this
  // unconditionally on mount would reset a non-zero offset restored from a
  // shared/bookmarked URL back to 0.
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
    getAuthorCountries().then(setCountries).catch(() => {});
  }, []);

  // Mirrors current filter/sort/paging state into the URL (replacing, not
  // pushing, history entries) so the address bar is always a shareable
  // snapshot of what's on screen.
  useEffect(() => {
    const isDefaultSort = sorts.length === 1 && sorts[0].key === 'worksCount' && sorts[0].dir === 'desc';
    const { sortBy, sortDir } = encodeSorts(sorts);
    setSearchParams(
      toSearchParams({
        search: debouncedQuery,
        country: countryFilter,
        minWorks,
        hasOrcid: hasOrcidOnly,
        sortBy: isDefaultSort ? undefined : sortBy,
        sortDir: isDefaultSort ? undefined : sortDir,
        pageSize: pageSize === DEFAULT_PAGE_SIZE ? undefined : pageSize,
        offset: offset || undefined,
      }),
      { replace: true },
    );
  }, [debouncedQuery, countryFilter, minWorks, hasOrcidOnly, sorts, pageSize, offset, setSearchParams]);

  const queryParams: AuthorsQuery = {
    search: debouncedQuery || undefined,
    country: countryFilter || undefined,
    minWorks: toFiniteNumber(minWorks),
    hasOrcid: hasOrcidOnly || undefined,
    ...encodeSorts(sorts),
    limit: pageSize,
    offset,
  };
  // isPending (not isLoading) and isPlaceholderData: see SearchPage.tsx.
  const { data, isPending: loading, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['authors', 'search', queryParams],
    queryFn: () => searchAuthors(queryParams),
    placeholderData: (prev) => prev,
  });
  const items = data?.items ?? [];
  const selection = useRowSelection();
  const pageRows = items.map((a) => ({ id: a.author_id, label: humanizeAuthors(a.display_name) || a.author_id }));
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
    setHasOrcidOnly(false);
  }

  function clearAllFilters() {
    setQuery('');
    clearMoreFilters();
  }

  const moreFiltersActiveCount = [countryFilter, minWorks, hasOrcidOnly].filter(Boolean).length;
  const hasAnyFilter = Boolean(query || moreFiltersActiveCount);

  const exportUrl = buildExportAuthorsCsvUrl({
    search: debouncedQuery || undefined,
    country: countryFilter || undefined,
    minWorks: toFiniteNumber(minWorks),
    hasOrcid: hasOrcidOnly || undefined,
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
              <span className="uiFieldLabel">Min papers</span>
              <input
                className="uiInput searchYearInput"
                type="number"
                min="0"
                placeholder="e.g. 5"
                value={minWorks}
                onChange={(e) => { setOffset(0); setMinWorks(e.target.value); }}
              />
            </label>

            <label className="uiCheck searchOaCheck">
              <input type="checkbox" checked={hasOrcidOnly} onChange={(e) => { setOffset(0); setHasOrcidOnly(e.target.checked); }} />
              <span>Has ORCID only</span>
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
            {selection.selected.size} author{selection.selected.size !== 1 ? "s" : ""} selected
          </span>
          <AddToResearchButton
            key={[...selection.selected.keys()].join(",")}
            items={[...selection.selected].map(([refId, label]) => ({ kind: "author", refId, label }))}
          />
          <button type="button" className="uiBtn uiBtnGhost" onClick={selection.clear}>
            Clear
          </button>
        </div>
      )}

      <section className="uiCard searchResultsCard">
        <div className="uiCardHead">
          <div className="uiCardTitle">
            <span>Authors</span>
            <span className="uiTag">{total.toLocaleString()} author{total !== 1 ? 's' : ''}</span>
          </div>
          <a className="uiBtn uiBtnGhost" href={exportUrl} target="_blank" rel="noreferrer">
            <LuDownload aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        </div>

        {(loading || isPlaceholderData) && (
          <div className="uiProgress" role="status" aria-label="Loading authors">
            <div className="uiProgressBar" />
          </div>
        )}

        <div className="searchTableWrap">
          {isError && <ErrorState message="Couldn't load authors." onRetry={() => refetch()} retrying={isFetching} />}

          {!isError && !loading && items.length === 0 && (
            <div className="searchEmptyState">
              <LuUserX aria-hidden="true" className="searchEmptyIcon" />
              <p className="searchEmptyTitle">No authors found</p>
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
                      label="Select all authors on this page"
                      checked={pageRows.length > 0 && pageSelected === pageRows.length}
                      indeterminate={pageSelected > 0 && pageSelected < pageRows.length}
                      disabled={loading}
                      onChange={() => selection.togglePage(pageRows)}
                    />
                  </th>
                  <SortableTh className="searchTh searchColCompact searchThCountry searchThCountrySep" sortKey="country" sorts={sorts} onSort={handleSort}>
                    Country
                  </SortableTh>
                  <SortableTh className="searchTh searchThTitle" sortKey="displayName" sorts={sorts} onSort={handleSort}>
                    Name
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThCount" sortKey="worksCount" sorts={sorts} onSort={handleSort}>
                    Papers
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThCitations" sortKey="citedByCount" sorts={sorts} onSort={handleSort}>
                    Citations
                  </SortableTh>
                  <SortableTh className="searchTh searchThNum searchThHIndex" sortKey="hIndex" sorts={sorts} onSort={handleSort} title="h-index within this corpus. Click to sort. Shift+click to add another sort column.">
                    h-index
                  </SortableTh>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <AuthorSkeletonRows />
                ) : (
                  items.map((a) => (
                    <tr
                      key={a.author_id}
                      className={`searchTr${selection.selected.has(a.author_id) ? ' searchTrSelected' : ''}`}
                      onClick={() => navigate(`/author/${a.author_id}`)}
                    >
                      <td className="searchTd searchTdCheck" onClick={(e) => e.stopPropagation()}>
                        <SelectionCheckbox
                          label={`Select ${humanizeAuthors(a.display_name) || a.author_id}`}
                          checked={selection.selected.has(a.author_id)}
                          onChange={() => selection.toggle(a.author_id, humanizeAuthors(a.display_name) || a.author_id)}
                        />
                      </td>
                      <td className="searchTd searchColCompact searchTdCountrySep">
                        {a.country_code || '—'}
                      </td>
                      <td className="searchTd searchTdTitle">
                        <div className="authorsNameCell">
                          <span className="authorsAvatar" aria-hidden="true"><LuUser size={14} /></span>
                          <div className="authorsNameCellText">
                            <div className="searchRowTitle">
                              {/* stopPropagation: the row's own click handler would navigate a second time. */}
                              <Link to={`/author/${a.author_id}`} className="searchRowLink" onClick={(e) => e.stopPropagation()}>
                                <Highlight text={humanizeAuthors(a.display_name) || a.author_id} query={debouncedQuery} />
                              </Link>
                            </div>
                            {a.orcid && <div className="searchRowSub">ORCID</div>}
                          </div>
                        </div>
                      </td>
                      <td className="searchTd searchTdNum mono">{a.works_count.toLocaleString()}</td>
                      <td className="searchTd searchTdNum mono">{a.cited_by_count?.toLocaleString() ?? 0}</td>
                      <td className="searchTd searchTdNum mono searchTdHIndex">{a.hIndex}</td>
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
