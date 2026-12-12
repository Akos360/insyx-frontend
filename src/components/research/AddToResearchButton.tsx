import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LuCheck, LuFolderPlus, LuPlus } from "react-icons/lu";
import { addResearchItem, createResearch, listResearch, type ResearchItemKind } from "../../api/research";
import "./research-widgets.css";

type Item = {
  kind: ResearchItemKind;
  refId: string;
  /** Title / name shown in the research's lists. */
  label: string;
};

type Props = Item | { items: Item[] };

/** "Add to research" popover for a paper, author or institution page, or for a selection of rows. */
export default function AddToResearchButton(props: Props) {
  const items = "items" in props ? props.items : [props];
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [addedTo, setAddedTo] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const { data: all = [], isPending } = useQuery({
    queryKey: ["research", "list"],
    queryFn: listResearch,
    enabled: open,
  });
  // Shared-with-me research is read-only.
  const researches = all.filter((r) => r.role === "owner");

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const add = useMutation({
    mutationFn: async (researchId: string) => {
      await addAll(researchId, items);
      return researchId;
    },
    onSuccess: (researchId) => {
      setAddedTo((s) => new Set(s).add(researchId));
      setError(null);
      qc.invalidateQueries({ queryKey: ["research"] });
    },
    onError: () => setError("Could not add it. Try again."),
  });

  const create = useMutation({
    mutationFn: async (name: string) => {
      const r = await createResearch({ name });
      await addAll(r.id, items);
      return r.id;
    },
    onSuccess: (researchId) => {
      setAddedTo((s) => new Set(s).add(researchId));
      setNewName("");
      setError(null);
      qc.invalidateQueries({ queryKey: ["research"] });
    },
    onError: () => setError("Could not create the research. Try again."),
  });

  return (
    <div className="addResearch" ref={ref}>
      <button
        type="button"
        className="uiBtn uiBtnSecondary"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <LuFolderPlus aria-hidden="true" />
        {"items" in props ? `Add ${items.length} to research` : "Add to research"}
      </button>
      {open && (
        <div className="addResearchPop uiCard" role="dialog" aria-label="Add to research">
          {isPending ? (
            <p className="addResearchMuted">Loading…</p>
          ) : researches.length === 0 ? (
            <p className="addResearchMuted">No research yet. Create the first one:</p>
          ) : (
            <ul className="addResearchList">
              {researches.map((r) => {
                const done = addedTo.has(r.id);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="addResearchItem"
                      disabled={done || add.isPending}
                      onClick={() => add.mutate(r.id)}
                    >
                      <span className="addResearchName">{r.name}</span>
                      {done ? <LuCheck aria-label="Added" /> : <LuPlus aria-hidden="true" />}
                    </button>
                    {done && <Link className="addResearchOpen" to={`/research/${r.id}`}>open</Link>}
                  </li>
                );
              })}
            </ul>
          )}
          <form
            className="addResearchNew"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim()) create.mutate(newName.trim());
            }}
          >
            <input
              className="uiInput"
              placeholder="New research name"
              aria-label="New research name"
              value={newName}
              maxLength={200}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button type="submit" className="uiBtn uiBtnPrimary" disabled={!newName.trim() || create.isPending}>
              Create
            </button>
          </form>
          {error && <p className="addResearchError" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}

// Sequential: a selection is at most one results page, and adding is idempotent on the backend.
async function addAll(researchId: string, items: Item[]) {
  for (const item of items) await addResearchItem(researchId, item);
}
