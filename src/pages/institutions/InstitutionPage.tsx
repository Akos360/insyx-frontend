import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BsBoxArrowUpRight } from 'react-icons/bs';
import BackLink from '../../components/common/BackLink';
import AddToResearchButton from '../../components/research/AddToResearchButton';
import ErrorState from '../../components/common/ErrorState';
import { AuthorRowSkeleton, WorkRowSkeleton } from '../../components/common/Skeletons';
import {
  getInstitution,
  getInstitutionAuthors,
  getInstitutionWorks,
  countryFlag,
} from '../../api/works';
import { humanizeAuthors } from '../../utils/authorNames';
import '../authors/author-page.css';

// Matches the backend's own PaginationQueryDto default (see works.service.ts).
const PAGE_SIZE = 25;

function humanizeSlug(value: string | null): string | null {
  if (!value) return null;
  return value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * One "load more" list (works or authors) as an infinite query: loaded pages
 * survive a refetch/refocus instead of collapsing back to the first page.
 * Both lists come back from the backend already ordered most-cited-first;
 * no client sort, since re-sorting only what's loaded so far (e.g. by title)
 * would silently hide higher-ranked items not yet loaded.
 */
function useInstitutionList<T>(
  institutionId: string,
  list: 'works' | 'authors',
  fetchPage: (id: string, params: { limit: number; offset: number }) => Promise<{ items: T[]; total: number }>,
) {
  const query = useInfiniteQuery({
    // Own key suffix so a persisted single-page entry can't be read as pages.
    queryKey: ['institution', institutionId, list, 'pages'],
    queryFn: ({ pageParam }) => fetchPage(institutionId, { limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0);
      return last.items.length > 0 && loaded < last.total ? loaded : undefined;
    },
    enabled: !!institutionId,
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  return { ...query, items, total: query.data?.pages[0].total ?? 0 };
}

/** Load-more button, or an inline retry if fetching the next page failed; nothing once all is loaded. */
function LoadMore({ list, label }: { list: ReturnType<typeof useInstitutionList<unknown>>; label: string }) {
  if (list.isFetchNextPageError) {
    return <ErrorState message={`Couldn't load more ${label}.`} onRetry={() => list.fetchNextPage()} retrying={list.isFetchingNextPage} />;
  }
  if (!list.hasNextPage) return null;
  return (
    <button
      type="button"
      className="uiBtn uiBtnSecondary authorLoadMoreBtn"
      onClick={() => list.fetchNextPage()}
      disabled={list.isFetchingNextPage}
    >
      {list.isFetchingNextPage ? 'Loading…' : `Load more (${list.total - list.items.length} remaining)`}
    </button>
  );
}

export default function InstitutionPage() {
  const { institutionId = '' } = useParams<{ institutionId: string }>();

  // isPending, not isLoading — under PersistQueryClientProvider, isLoading is
  // falsely false during the IndexedDB-restore window (pending but not yet
  // fetching), which would flash the "not found" state on every hard refresh.
  const { data: institution, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['institution', institutionId],
    queryFn: () => getInstitution(institutionId),
    enabled: !!institutionId,
  });

  const works = useInstitutionList(institutionId, 'works', getInstitutionWorks);
  const authors = useInstitutionList(institutionId, 'authors', getInstitutionAuthors);
  const authorsTotal = authors.total;

  if (isPending) return (
    <div className="authorPage">
      <BackLink to="/institutions" label="All Institutions" />
      <div className="authorHeader">
        <div className="authorHeaderMain">
          <span className="uiSkel" style={{ width: 40, height: 40, borderRadius: '50%' }} />
          <div>
            <span className="uiSkel" style={{ display: 'block', height: 22, width: 220, marginBottom: 8 }} />
            <span className="uiSkel" style={{ display: 'block', height: 13, width: 120 }} />
          </div>
        </div>
      </div>
      <div className="authorStats">
        {Array.from({ length: 3 }).map((_, i) => (
          <div className="authorStat" key={i}>
            <span className="uiSkel" style={{ display: 'block', height: 20, width: 40, marginBottom: 6 }} />
            <span className="uiSkel" style={{ display: 'block', height: 10, width: 60 }} />
          </div>
        ))}
      </div>
      <div className="authorBody">
        <div className="authorSection authorPapers">
          <div className="authorSectionTitle">Works</div>
          <div className="authorPaperList">
            {Array.from({ length: 4 }).map((_, i) => <WorkRowSkeleton key={i} />)}
          </div>
        </div>
        <div className="authorSection">
          <div className="authorSectionTitle">Authors</div>
          <div className="authorsList">
            {Array.from({ length: 4 }).map((_, i) => <AuthorRowSkeleton key={i} />)}
          </div>
        </div>
      </div>
    </div>
  );
  // Unknown ids come back as a successful empty response — only that is
  // "not found"; a failed request may well be for an institution that exists.
  if (!institution) return (
    <div className="authorPage">
      {isError ? (
        <>
          <BackLink to="/institutions" label="All Institutions" />
          <ErrorState message="Couldn't load this institution." onRetry={refetch} retrying={isFetching} />
        </>
      ) : (
        <div className="authorStatus">Institution not found. <Link to="/institutions">Back to institutions</Link></div>
      )}
    </div>
  );

  const flag = countryFlag(institution.countryCode);

  return (
    <div className="authorPage">
      <BackLink to="/institutions" label="All Institutions" />

      <div className="authorHeader">
        <div className="authorHeaderMain">
          {flag && <span className="authorFlag">{flag}</span>}
          <div>
            <h1 className="authorName">{institution.name}</h1>
            {institution.institutionType && (
              <p className="authorInstitution">{humanizeSlug(institution.institutionType)}</p>
            )}
            {institution.countryCode && (
              <p className="authorCountry">{institution.countryCode}</p>
            )}
          </div>
        </div>
        <AddToResearchButton kind="institution" refId={institutionId} label={institution.name} />
        {institution.homepageUrl && (
          <a
            className="authorOrcid"
            href={institution.homepageUrl}
            target="_blank"
            rel="noreferrer"
            title="Visit homepage"
          >
            <span>Homepage</span>
            <BsBoxArrowUpRight size={11} />
          </a>
        )}
      </div>

      <div className="authorStats">
        <div className="authorStat">
          <span className="authorStatValue">{institution.workCount.toLocaleString()}</span>
          <span className="authorStatLabel">Works</span>
        </div>
        <div className="authorStat">
          <span className="authorStatValue">{institution.citationCount.toLocaleString()}</span>
          <span className="authorStatLabel">Total citations</span>
        </div>
        <div className="authorStat">
          <span className="authorStatValue">{authorsTotal}</span>
          <span className="authorStatLabel">{authorsTotal === 1 ? 'Author' : 'Authors'}</span>
        </div>
        {institution.ror && (
          <div className="authorStat">
            <span className="authorStatValue"><BsBoxArrowUpRight size={14} /></span>
            <span className="authorStatLabel">
              <a href={institution.ror} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>ROR</a>
            </span>
          </div>
        )}
      </div>

      <div className="authorBody">
        <div className="authorSection authorPapers">
          <div className="authorSectionHead">
            <div className="authorSectionTitle">Works ({works.total})</div>
          </div>
          <div className="authorPaperList">
            {works.isPending && Array.from({ length: 4 }).map((_, i) => <WorkRowSkeleton key={i} />)}
            {works.isError && !works.data && (
              <ErrorState message="Couldn't load works." onRetry={works.refetch} retrying={works.isFetching} />
            )}
            {works.isSuccess && works.items.length === 0 && <div className="authorStatus">No works on record for this institution.</div>}
            {works.items.map(w => (
              <Link key={w.id} to={`/paper/${w.id}`} className="authorPaperItem">
                <div className="authorPaperMeta">
                  <span className="authorPaperYear">{w.publication_year}</span>
                  {w.field && <span className="authorPaperField">{w.field}</span>}
                  {w.is_oa && <span className="authorPaperOa">OA</span>}
                </div>
                <div className="authorPaperTitle">{w.title ?? w.id}</div>
                {w.source_name && (
                  <div className="authorPaperSource">
                    {w.source_name}
                    {w.cited_by_count != null && (
                      <span className="authorPaperCites">{w.cited_by_count.toLocaleString()} citations</span>
                    )}
                  </div>
                )}
              </Link>
            ))}
          </div>
          <LoadMore list={works} label="works" />
        </div>

        <div className="authorSection">
          <div className="authorSectionHead">
            <div className="authorSectionTitle">Authors ({authorsTotal})</div>
          </div>
          <div className="authorsList">
            {authors.isPending && Array.from({ length: 4 }).map((_, i) => <AuthorRowSkeleton key={i} />)}
            {authors.isError && !authors.data && (
              <ErrorState message="Couldn't load authors." onRetry={authors.refetch} retrying={authors.isFetching} />
            )}
            {authors.isSuccess && authors.items.length === 0 && <div className="authorStatus">No author data on record for this institution.</div>}
            {authors.items.map(a => (
              <Link key={a.author_id} to={`/author/${a.author_id}`} className="authorsCard">
                <span className="authorsFlag">{countryFlag(a.country_code)}</span>
                <div className="authorsCardBody">
                  <span className="authorsName">{humanizeAuthors(a.display_name) || a.author_id}</span>
                </div>
                <div className="authorsCardMeta">
                  <span className="authorsPaperBadge">{a.works_count} {a.works_count === 1 ? 'paper' : 'papers'}</span>
                  <span
                    className={`authorsOrcidDot${a.orcid ? '' : ' authorsOrcidDotHidden'}`}
                    title={a.orcid ? 'Has ORCID' : undefined}
                  >
                    ID
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <LoadMore list={authors} label="authors" />
        </div>
      </div>
    </div>
  );
}
