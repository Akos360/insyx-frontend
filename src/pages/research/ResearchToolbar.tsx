import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LuDownload, LuLock, LuLockOpen, LuShare2, LuX } from "react-icons/lu";
import {
  freezeResearch, getResearchCitations, listResearchShares, researchCsvUrl, shareResearch, unfreezeResearch,
  unshareResearch, type ResearchDetail,
} from "../../api/research";
import { buildBibTeXFile } from "../../utils/bibtex";

function apiMessage(err: unknown, fallback: string): string {
  const m = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(" ") : m ?? fallback;
}

function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function fileSlug(name: string): string {
  return name.replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "research";
}

// Export is for everyone who can read it; freeze and share are owner only.
export default function ResearchToolbar({ research }: { research: ResearchDetail }) {
  const isOwner = research.role === "owner";
  const qc = useQueryClient();
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bib = useMutation({
    mutationFn: () => getResearchCitations(research.id),
    onSuccess: (rows) => {
      setError(null);
      downloadText(buildBibTeXFile(rows), `insyx-${fileSlug(research.name)}.bib`, "application/x-bibtex");
    },
    onError: (e) => setError(apiMessage(e, "Could not build the BibTeX file.")),
  });

  const freeze = useMutation({
    mutationFn: () => (research.frozenAt ? unfreezeResearch(research.id) : freezeResearch(research.id)),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ["research"] });
    },
    onError: (e) => setError(apiMessage(e, "Could not change the freeze.")),
  });

  return (
    <div className="researchToolbar">
      <div className="researchToolbarRow">
        <a className="uiBtn uiBtnSecondary" href={researchCsvUrl(research.id)} target="_blank" rel="noreferrer">
          <LuDownload aria-hidden="true" /> CSV
        </a>
        <button type="button" className="uiBtn uiBtnSecondary" onClick={() => bib.mutate()} disabled={bib.isPending}>
          <LuDownload aria-hidden="true" /> {bib.isPending ? "Building…" : "BibTeX"}
        </button>
        {isOwner && (
          <>
            <button
              type="button"
              className="uiBtn uiBtnSecondary"
              disabled={freeze.isPending}
              onClick={() => {
                if (research.frozenAt && !window.confirm("Unfreeze? The pool goes back to the hand-picked papers plus the live filters, so its charts can change again.")) return;
                freeze.mutate();
              }}
              title={research.frozenAt
                ? "Back to the live pool"
                : "Fix the pool to the papers it has now, so charts and exports stay the same after new data arrives (for thesis figures)"}
            >
              {research.frozenAt ? <LuLockOpen aria-hidden="true" /> : <LuLock aria-hidden="true" />}
              {research.frozenAt ? "Unfreeze" : "Freeze"}
            </button>
            <button
              type="button"
              className={"uiBtn uiBtnSecondary" + (shareOpen ? " uiBtnActive" : "")}
              aria-expanded={shareOpen}
              onClick={() => setShareOpen((o) => !o)}
            >
              <LuShare2 aria-hidden="true" /> Share
            </button>
          </>
        )}
      </div>
      {error && <p className="researchError" role="alert">{error}</p>}
      {isOwner && shareOpen && <SharePanel researchId={research.id} />}
    </div>
  );
}

function SharePanel({ researchId }: { researchId: string }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const { data: shares = [], isPending } = useQuery({
    queryKey: ["research", researchId, "shares"],
    queryFn: () => listResearchShares(researchId),
  });
  const add = useMutation({
    mutationFn: () => shareResearch(researchId, email.trim()),
    onSuccess: () => {
      setEmail("");
      qc.invalidateQueries({ queryKey: ["research", researchId, "shares"] });
    },
  });
  const remove = useMutation({
    mutationFn: (userId: string) => unshareResearch(researchId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["research", researchId, "shares"] }),
  });

  return (
    <div className="uiCard researchCard researchSharePanel">
      <p className="researchHint">
        People you share with can see everything here (charts, papers, notes) but can't change anything. They need an
        Insyx account.
      </p>
      <form
        className="researchShareForm"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) add.mutate();
        }}
      >
        <input
          className="uiInput"
          type="email"
          required
          placeholder="their account email"
          aria-label="Email to share with"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="uiBtn uiBtnPrimary" disabled={add.isPending}>Share</button>
      </form>
      {add.isError && <p className="researchError" role="alert">{apiMessage(add.error, "Could not share.")}</p>}
      {isPending ? (
        <p className="researchMuted">Loading…</p>
      ) : shares.length === 0 ? (
        <p className="researchMuted">Not shared with anyone.</p>
      ) : (
        <ul className="researchShareList">
          {shares.map((s) => (
            <li key={s.userId}>
              <span>{s.name ? `${s.name} (${s.email})` : s.email}</span>
              <button
                type="button"
                className="researchIconBtn"
                aria-label={`Stop sharing with ${s.email}`}
                title="Stop sharing"
                onClick={() => remove.mutate(s.userId)}
              >
                <LuX aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
