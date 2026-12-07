import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LuFolderOpen, LuPlus } from "react-icons/lu";
import { createResearch, listResearch, type ResearchFilters } from "../../api/research";
import { getWorkDomains, getWorkFields } from "../../api/works";
import PoolFiltersEditor from "../../components/research/PoolFiltersEditor";
import ErrorState from "../../components/common/ErrorState";
import { describeFilters, isEmptyFilters } from "./describeFilters";
import "./research.css";

/** My research workspaces, plus the form to start a new one. */
export default function ResearchListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: researches, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["research", "list"],
    queryFn: listResearch,
  });
  const { data: fields = [] } = useQuery({ queryKey: ["work-fields"], queryFn: getWorkFields });
  const { data: domains = [] } = useQuery({ queryKey: ["work-domains"], queryFn: getWorkDomains });

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [filters, setFilters] = useState<ResearchFilters>({});

  const create = useMutation({
    mutationFn: () =>
      createResearch({
        name: name.trim(),
        description: description.trim() || undefined,
        filters: isEmptyFilters(filters) ? null : filters,
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["research"] });
      navigate(`/research/${r.id}`);
    },
  });

  return (
    <main className="researchPage">
      <header className="researchListHead">
        <div>
          <h1 className="researchTitle">Research</h1>
          <p className="researchLead">
            Collect papers by hand or by filters, save authors and institutions, keep notes, and see the pool's
            charts and map. Filter-based pools stay live: new data changes the charts.
          </p>
        </div>
        {!creating && (
          <button type="button" className="uiBtn uiBtnPrimary" onClick={() => setCreating(true)}>
            <LuPlus aria-hidden="true" /> New research
          </button>
        )}
      </header>

      {creating && (
        <form
          className="uiCard researchCard researchNewForm"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) create.mutate();
          }}
        >
          <h2 className="researchCardTitle">New research</h2>
          <label className="poolFilter">
            <span className="uiFieldLabel">Name</span>
            <input className="uiInput" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <label className="poolFilter">
            <span className="uiFieldLabel">Description (optional)</span>
            <input className="uiInput" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <p className="researchHint">
            Paper pool by filters (optional). Leave empty to pick papers by hand with "Add to research" on any paper page.
          </p>
          <PoolFiltersEditor value={filters} onChange={setFilters} fields={fields} domains={domains} />
          {create.isError && <p className="researchError" role="alert">Could not create the research. Check the values and try again.</p>}
          <div className="researchFormActions">
            <button type="button" className="uiBtn uiBtnGhost" onClick={() => setCreating(false)}>Cancel</button>
            <button type="submit" className="uiBtn uiBtnPrimary" disabled={!name.trim() || create.isPending}>
              {create.isPending ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      )}

      {isPending ? (
        <p className="researchMuted">Loading…</p>
      ) : isError ? (
        <ErrorState message="Couldn't load your research." onRetry={() => refetch()} retrying={isFetching} />
      ) : researches.length === 0 ? (
        !creating && (
          <div className="uiCard researchCard researchEmpty">
            <LuFolderOpen aria-hidden="true" />
            <p>No research yet. Start one here, from a search ("Save as research"), or from any paper, author or institution page.</p>
          </div>
        )
      ) : (
        <ul className="researchGrid">
          {researches.map((r) => (
            <li key={r.id}>
              <Link to={`/research/${r.id}`} className="uiCard researchCard researchTile">
                <span className="researchTileName">
                  {r.name}
                  {r.frozenAt && <span className="uiTag uiTagMuted researchTileTag">frozen</span>}
                  {r.role === "viewer" && <span className="uiTag uiTagAccent researchTileTag">shared with me</span>}
                </span>
                {r.role === "viewer" && <span className="researchTileMeta">by {r.ownerEmail ?? "another user"}</span>}
                {r.description && <span className="researchTileDesc">{r.description}</span>}
                <span className="researchTileMeta">
                  {r.counts.work} picked papers · {r.counts.author} authors · {r.counts.institution} institutions
                </span>
                <span className="researchTileMeta">
                  {r.filters ? `Filters: ${describeFilters(r.filters)}` : "Hand-picked papers only"}
                </span>
                <span className="researchTileDate">Updated {new Date(r.updatedAt).toLocaleDateString()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
