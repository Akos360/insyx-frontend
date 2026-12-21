import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import ReactECharts from "echarts-for-react";
import { LuTrash2, LuX } from "react-icons/lu";
import {
  deleteResearch, getResearch, getResearchInstitutions, getResearchWorks, listResearch, removeResearchItem,
  updateResearch, updateResearchItem, type ResearchDetail, type ResearchFilters, type ResearchItem,
  type ResearchItemKind, type ResearchSummary,
} from "../../api/research";
import { getWorkDomains, getWorkFields } from "../../api/works";
import BackLink from "../../components/common/BackLink";
import ErrorState from "../../components/common/ErrorState";
import Pagination from "../../components/common/Pagination";
import { useToast } from "../../components/common/useToast";
import { ACTION_TOAST_MS, type ToastContextValue } from "../../components/common/toast-context";
import ChartStatus from "../../components/charts/ChartStatus";
import PoolFiltersEditor from "../../components/research/PoolFiltersEditor";
import ResearchMap from "../../components/research/ResearchMap";
import { CHART_LIST, chartAriaLabel } from "../../charts/chartList";
import { buildChartOption, makeThemeColors } from "../../charts/buildChartOption";
import { useWorksStats, CHART_SERIES } from "../../charts/useWorksStats";
import { useTheme } from "../../theme/useTheme";
import { describeFilters, isEmptyFilters } from "./describeFilters";
import ResearchToolbar from "./ResearchToolbar";
import "./research.css";

const TABS = [
  { id: "charts", label: "Charts" },
  { id: "papers", label: "Papers" },
  { id: "authors", label: "Authors" },
  { id: "institutions", label: "Institutions" },
  { id: "map", label: "Map" },
  { id: "notes", label: "Notes" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const PAGE_SIZE = 50;
const NOTES_SAVE_DELAY_MS = 800;
const LIST_KEY = ["research", "list"];

// Hides the research from the list now and deletes it only once the undo toast has run out.
// shortcut: the timer lives in this tab, so closing it before the toast ends keeps the research; move to a server-side soft delete if that matters.
function deleteWithUndo(id: string, qc: QueryClient, toast: ToastContextValue) {
  // Load the list first if it isn't cached, so the list page can't fetch the research back in.
  void qc.ensureQueryData({ queryKey: LIST_KEY, queryFn: listResearch })
    .then(() => qc.setQueryData<ResearchSummary[]>(LIST_KEY, (rs) => rs?.filter((r) => r.id !== id)))
    .catch(() => {});
  const timer = setTimeout(() => {
    deleteResearch(id)
      .catch((err) => {
        console.error("[ResearchPage] delete failed", err);
        toast.show("Couldn't delete the research.", { tone: "error" });
      })
      .finally(() => qc.invalidateQueries({ queryKey: LIST_KEY }));
  }, ACTION_TOAST_MS);
  toast.show("Research deleted.", {
    action: {
      label: "Undo",
      onClick: () => {
        clearTimeout(timer);
        qc.invalidateQueries({ queryKey: LIST_KEY });
      },
    },
  });
}

export default function ResearchPage() {
  const { researchId = "" } = useParams<{ researchId: string }>();
  const [params, setParams] = useSearchParams();
  const tab: TabId = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "charts");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const { data: research, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["research", researchId, "detail"],
    queryFn: () => getResearch(researchId),
    // Cheap Postgres read; always show the saved notes and items, not a cached copy.
    staleTime: 0,
  });

  // Any change to the research can change its pool: refetch its charts, papers and map too.
  const invalidate = () => qc.invalidateQueries({ queryKey: ["research"] });

  const update = useMutation({
    mutationFn: (body: Parameters<typeof updateResearch>[1]) => updateResearch(researchId, body),
    onSuccess: invalidate,
  });

  if (isPending) return <main className="researchPage"><p className="researchMuted">Loading…</p></main>;
  if (isError) {
    return (
      <main className="researchPage">
        <BackLink to="/research" label="All research" />
        <ErrorState message="Couldn't load this research (it may have been deleted)." onRetry={() => refetch()} retrying={isFetching} />
      </main>
    );
  }

  function setTab(id: TabId) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", id);
      return next;
    }, { replace: true });
  }

  return (
    <main className="researchPage">
      <BackLink to="/research" label="All research" />
      <ResearchHeader
        // Remount when the saved values change, so the inputs show what the server has.
        key={`${research.name}|${research.description ?? ""}`}
        research={research}
        onRename={(name) => update.mutate({ name })}
        onDescribe={(description) => update.mutate({ description })}
        onDelete={() => {
          // Keep the detail cache (no removeQueries): removing it re-renders this still-mounted page into a refetch (404).
          deleteWithUndo(researchId, qc, toast);
          navigate("/research");
        }}
      />

      <nav className="uiSeg researchTabs" aria-label="Research sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={"uiSegBtn" + (tab === t.id ? " uiSegOn" : "")}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "charts" && <ChartsTab researchId={researchId} />}
      {tab === "papers" && (
        <PapersTab
          // Saved filters changed: start over with a fresh draft and the first page.
          key={JSON.stringify(research.filters)}
          research={research}
          onSaveFilters={(filters) => update.mutate({ filters })}
          saving={update.isPending}
          onChanged={invalidate}
        />
      )}
      {tab === "authors" && <ItemsTab research={research} kind="author" onChanged={invalidate} />}
      {tab === "institutions" && <ItemsTab research={research} kind="institution" onChanged={invalidate} />}
      {tab === "map" && <MapTab researchId={researchId} />}
      {tab === "notes" && (research.role === "viewer"
        ? <section className="uiCard researchCard"><h2 className="researchCardTitle">Notes</h2><p className="researchNotesText">{research.notes || "No notes yet."}</p></section>
        : <NotesTab research={research} />)}
    </main>
  );
}

function ResearchHeader({
  research, onRename, onDescribe, onDelete,
}: {
  research: ResearchDetail;
  onRename: (name: string) => void;
  onDescribe: (description: string | null) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(research.name);
  const [description, setDescription] = useState(research.description ?? "");
  const pickedCount = research.items.filter((i) => i.kind === "work").length;
  const poolLine = research.frozenAt
    ? `Frozen ${new Date(research.frozenAt).toLocaleDateString()}: fixed at ${research.frozenCount?.toLocaleString()} papers. Picks and filters are kept but ignored until unfrozen.`
    : `Pool: ${pickedCount} hand-picked papers${research.filters ? ` + every paper matching ${describeFilters(research.filters)}` : ""}`;

  if (research.role === "viewer") {
    return (
      <header className="researchHead">
        <div className="researchHeadMain">
          <h1 className="researchTitle">{research.name}</h1>
          {research.description && <p className="researchLead">{research.description}</p>}
          <p className="researchTileMeta">
            <span className="uiTag uiTagMuted">read-only</span> Shared by {research.ownerEmail ?? "its owner"}
          </p>
          <p className="researchTileMeta">{poolLine}</p>
        </div>
        <ResearchToolbar research={research} />
      </header>
    );
  }

  return (
    <header className="researchHead">
      <div className="researchHeadMain">
        <input
          className="researchNameInput"
          aria-label="Research name"
          value={name}
          maxLength={200}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== research.name) onRename(name.trim());
            else setName(research.name);
          }}
        />
        <input
          className="researchDescInput"
          aria-label="Research description"
          placeholder="Add a description…"
          value={description}
          maxLength={2000}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => {
            if (description.trim() !== (research.description ?? "")) onDescribe(description.trim() || null);
          }}
        />
        <p className={"researchTileMeta" + (research.frozenAt ? " researchFrozenLine" : "")}>{poolLine}</p>
      </div>
      <div className="researchHeadSide">
        <ResearchToolbar research={research} />
        <button type="button" className="uiBtn uiBtnDanger" onClick={onDelete}>
          <LuTrash2 aria-hidden="true" /> Delete
        </button>
      </div>
    </header>
  );
}

function ChartsTab({ researchId }: { researchId: string }) {
  const { theme } = useTheme();
  const { data, queries } = useWorksStats({ researchId });
  const charts = CHART_LIST;
  const options = useMemo(() => {
    const ct = makeThemeColors(theme === "dark");
    return Object.fromEntries(charts.map((c) => [c.id, buildChartOption(c.id, data, ct)]));
  }, [data, theme, charts]);

  return (
    <section className="researchChartGrid" aria-label="Charts of the research pool">
      {charts.map((c) => {
        const series = CHART_SERIES[c.id];
        return (
          <div key={c.id} className="uiCard researchChart">
            <div className="researchChartHead">{c.title}</div>
            <div className="researchChartBody">
              <ChartStatus query={queries[series]} empty={data[series].length === 0}>
                <div role="img" aria-label={chartAriaLabel(c)} style={{ height: "100%" }}>
                  <ReactECharts option={options[c.id]} style={{ height: "100%", width: "100%" }} notMerge />
                </div>
              </ChartStatus>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function PapersTab({
  research, onSaveFilters, saving, onChanged,
}: {
  research: ResearchDetail;
  onSaveFilters: (filters: ResearchFilters | null) => void;
  saving: boolean;
  onChanged: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [draft, setDraft] = useState<ResearchFilters>(research.filters ?? {});
  const { data: fields = [] } = useQuery({ queryKey: ["work-fields"], queryFn: getWorkFields });
  const { data: domains = [] } = useQuery({ queryKey: ["work-domains"], queryFn: getWorkDomains });
  // Viewers can't edit; a frozen pool is locked until unfrozen.
  const canEditPool = research.role === "owner" && !research.frozenAt;

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["research", research.id, "works", offset, pageSize],
    queryFn: () => getResearchWorks(research.id, pageSize, offset),
  });

  const picked = new Map(research.items.filter((i) => i.kind === "work").map((i) => [i.refId, i]));
  const dirty = JSON.stringify(isEmptyFilters(draft) ? null : draft) !== JSON.stringify(research.filters ?? null);

  async function unpick(item: ResearchItem) {
    await removeResearchItem(research.id, item.id);
    onChanged();
  }

  return (
    <section className="researchStack">
      {canEditPool && (
      <div className="uiCard researchCard">
        <h2 className="researchCardTitle">Pool filters</h2>
        <p className="researchHint">
          Every paper matching these is in the pool, together with the papers you add by hand. Leave all empty for a
          hand-picked pool only.
        </p>
        <PoolFiltersEditor value={draft} onChange={setDraft} fields={fields} domains={domains} />
        <div className="researchFormActions">
          <button type="button" className="uiBtn uiBtnGhost" disabled={!dirty} onClick={() => setDraft(research.filters ?? {})}>
            Undo
          </button>
          <button
            type="button"
            className="uiBtn uiBtnPrimary"
            disabled={!dirty || saving}
            onClick={() => {
              setOffset(0);
              onSaveFilters(isEmptyFilters(draft) ? null : draft);
            }}
          >
            Save filters
          </button>
        </div>
      </div>
      )}

      <div className="uiCard researchCard">
        <h2 className="researchCardTitle">
          Papers in the pool{data ? ` (${data.total.toLocaleString()})` : ""}
        </h2>
        {isPending ? (
          <p className="researchMuted">Loading…</p>
        ) : isError ? (
          <ErrorState message="Couldn't load the papers." onRetry={() => refetch()} retrying={isFetching} />
        ) : data.items.length === 0 ? (
          <p className="researchMuted">
            The pool is empty. Set filters above, or open a paper and use "Add to research".
          </p>
        ) : (
          <>
            <table className="researchTable">
              <thead>
                <tr><th>Title</th><th>Year</th><th>Citations</th><th>Access</th><th /></tr>
              </thead>
              <tbody>
                {data.items.map((w) => {
                  const item = picked.get(w.id);
                  return (
                    <tr key={w.id}>
                      <td>
                        <Link to={`/paper/${w.id}`}>{w.title}</Link>
                        {item && <span className="uiTag uiTagAccent researchPickedTag">picked</span>}
                      </td>
                      <td>{w.publication_year ?? "–"}</td>
                      <td>{w.cited_by_count.toLocaleString()}</td>
                      <td>{w.is_oa ? "open" : "closed"}</td>
                      <td>
                        {item && canEditPool && (
                          <button type="button" className="researchIconBtn" aria-label="Remove from research" title="Remove from research" onClick={() => unpick(item)}>
                            <LuX aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination
              total={data.total}
              offset={offset}
              pageSize={pageSize}
              itemCount={data.items.length}
              onOffsetChange={setOffset}
              onPageSizeChange={(n) => { setOffset(0); setPageSize(n); }}
            />
          </>
        )}
      </div>
    </section>
  );
}

function ItemsTab({ research, kind, onChanged }: { research: ResearchDetail; kind: ResearchItemKind; onChanged: () => void }) {
  const items = research.items.filter((i) => i.kind === kind);
  const readOnly = research.role === "viewer";
  const what = kind === "author" ? "authors" : "institutions";
  const path = kind === "author" ? "/author" : "/institution";

  if (items.length === 0) {
    return (
      <div className="uiCard researchCard">
        <p className="researchMuted">
          No {what} saved yet.{readOnly ? "" : <> Open an {kind} (from <Link to={kind === "author" ? "/authors" : "/institutions"}>{what}</Link> or a paper)
          and use "Add to research".</>}
        </p>
      </div>
    );
  }
  return (
    <ul className="researchItems">
      {items.map((item) => (
        <li key={item.id} className="uiCard researchCard researchItem">
          <div className="researchItemHead">
            <Link to={`${path}/${item.refId}`} className="researchItemName">{item.label}</Link>
            {!readOnly && <button
              type="button"
              className="researchIconBtn"
              aria-label={`Remove ${item.label}`}
              title="Remove from research"
              onClick={async () => {
                await removeResearchItem(research.id, item.id);
                onChanged();
              }}
            >
              <LuX aria-hidden="true" />
            </button>}
          </div>
          {readOnly
            ? item.note && <p className="researchItemNoteText">{item.note}</p>
            : <ItemNote researchId={research.id} item={item} />}
        </li>
      ))}
    </ul>
  );
}

function ItemNote({ researchId, item }: { researchId: string; item: ResearchItem }) {
  const qc = useQueryClient();
  const [note, setNote] = useState(item.note ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  return (
    <label className="researchItemNote">
      <span className="uiFieldLabel">Note {status && <span className="researchSaveStatus">{status === "error" ? "not saved" : status}</span>}</span>
      <textarea
        className="uiInput researchTextarea"
        rows={2}
        maxLength={20000}
        value={note}
        placeholder="Why it matters for this research…"
        onChange={(e) => setNote(e.target.value)}
        onBlur={async () => {
          if (note === (item.note ?? "")) return;
          setStatus("saving");
          try {
            await updateResearchItem(researchId, item.id, note || null);
            qc.setQueryData<ResearchDetail>(["research", researchId, "detail"], (d) =>
              d ? { ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, note: note || null } : i)) } : d,
            );
            setStatus("saved");
          } catch {
            setStatus("error");
          }
        }}
      />
    </label>
  );
}

function MapTab({ researchId }: { researchId: string }) {
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["research", researchId, "institutions"],
    queryFn: () => getResearchInstitutions(researchId),
  });
  if (isPending) return <p className="researchMuted">Loading…</p>;
  if (isError) return <ErrorState message="Couldn't load the map data." onRetry={() => refetch()} retrying={isFetching} />;
  return (
    <section className="researchStack">
      <div className="uiCard researchCard researchMapCard">
        <ResearchMap rows={data} />
      </div>
      <p className="researchHint">
        {data.length.toLocaleString()} institutions. Circle size = papers in this research; darker = more citations
        per paper; orange ring = saved to this research. Click a circle to open the institution.
      </p>
    </section>
  );
}

function NotesTab({ research }: { research: ResearchDetail }) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState(research.notes ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const lastSaved = useRef(research.notes ?? "");
  const latest = useRef(notes);

  // Leaving the tab before the save delay would drop the last keystrokes: flush them on unmount.
  useEffect(() => () => {
    if (latest.current === lastSaved.current) return;
    const text = latest.current || null;
    void updateResearch(research.id, { notes: text }).then(() =>
      qc.setQueryData<ResearchDetail>(["research", research.id, "detail"], (d) => (d ? { ...d, notes: text } : d)),
    );
  }, [research.id, qc]);

  // Saves itself a moment after typing stops.
  useEffect(() => {
    if (notes === lastSaved.current) return;
    const t = setTimeout(async () => {
      setStatus("saving");
      try {
        await updateResearch(research.id, { notes: notes || null });
        lastSaved.current = notes;
        qc.setQueryData<ResearchDetail>(["research", research.id, "detail"], (d) => (d ? { ...d, notes: notes || null } : d));
        setStatus("saved");
      } catch {
        setStatus("error");
      }
    }, NOTES_SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [notes, research.id, qc]);

  return (
    <section className="uiCard researchCard">
      <div className="researchNotesHead">
        <h2 className="researchCardTitle">Notes</h2>
        <span className="researchSaveStatus" aria-live="polite">
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Not saved, keep typing to retry" : ""}
        </span>
      </div>
      <textarea
        className="uiInput researchTextarea researchNotes"
        aria-label="Research notes"
        maxLength={100000}
        value={notes}
        placeholder="Hypotheses, findings, what to read next…"
        onChange={(e) => {
          latest.current = e.target.value;
          setNotes(e.target.value);
          setStatus("");
        }}
      />
    </section>
  );
}
