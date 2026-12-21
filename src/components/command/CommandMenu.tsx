import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LuSearch } from "react-icons/lu";
import { searchAuthors, searchInstitutions, searchWorks } from "../../api/works";
import { humanizeAuthors } from "../../utils/authorNames";
import { useTheme } from "../../theme/useTheme";
import { exploreItems } from "../layout/navItems";
import "./command-menu.css";

const DEBOUNCE_MS = 250;
const MIN_LIVE_CHARS = 2;
const LIVE_LIMIT = 5;

const PAGES = [
  { to: "/explore", label: "Overview" },
  ...exploreItems,
  { to: "/account", label: "Account" },
  { to: "/settings", label: "Settings" },
];

type Command = { group: string; label: string; run: () => void };

type CommandMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange]);

  // The native modal dialog traps focus and returns it to the opener on close.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  const live = open && debounced.length >= MIN_LIVE_CHARS;
  const works = useQuery({
    queryKey: ["works", "search", { search: debounced, limit: LIVE_LIMIT }],
    queryFn: () => searchWorks({ search: debounced, limit: LIVE_LIMIT }),
    enabled: live,
  });
  const authors = useQuery({
    queryKey: ["authors", "search", { search: debounced, limit: LIVE_LIMIT }],
    queryFn: () => searchAuthors({ search: debounced, limit: LIVE_LIMIT }),
    enabled: live,
  });
  const institutions = useQuery({
    queryKey: ["institutions", "search", debounced],
    queryFn: () => searchInstitutions(debounced),
    enabled: live,
  });

  const go = (to: string) => () => navigate(to);
  const q = query.trim().toLowerCase();
  const matches = (label: string) => label.toLowerCase().includes(q);
  const commands: Command[] = [
    ...PAGES.filter((p) => matches(p.label)).map((p) => ({ group: "Pages", label: p.label, run: go(p.to) })),
    ...[
      { group: "Actions", label: "Toggle theme", run: toggleTheme },
      { group: "Actions", label: "New search", run: go("/search") },
    ].filter((a) => matches(a.label)),
    ...(live ? [
      ...(works.data?.items ?? []).map((w) => ({ group: "Papers", label: w.title, run: go(`/paper/${w.id}`) })),
      ...(authors.data?.items ?? []).map((a) => ({
        group: "Authors", label: humanizeAuthors(a.display_name) || a.author_id, run: go(`/author/${a.author_id}`),
      })),
      ...(institutions.data ?? []).slice(0, LIVE_LIMIT).map((i) => ({
        group: "Institutions", label: i.name, run: go(`/institution/${i.id}`),
      })),
    ] : []),
  ];
  const groups = [...new Set(commands.map((c) => c.group))];
  const searching = live && (works.isFetching || authors.isFetching || institutions.isFetching);
  const activeIndex = Math.min(active, commands.length - 1);
  const optionId = (i: number) => `${listId}-${i}`;

  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
  });

  function run(command: Command) {
    onOpenChange(false);
    command.run();
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (commands.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + commands.length) % commands.length);
    } else if (event.key === "Enter" && commands[activeIndex]) {
      event.preventDefault();
      run(commands[activeIndex]);
    } else if (event.key === "Escape") {
      // Handled here, not by the dialog's own cancel, so the state and the dialog close together.
      event.preventDefault();
      onOpenChange(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="commandMenu"
      aria-label="Command menu"
      onClose={() => {
        onOpenChange(false);
        setQuery("");
        setActive(0);
      }}
      // A click on the backdrop lands on the dialog element itself.
      onClick={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}
    >
      {open && (
        <>
          <div className="commandMenuInputWrap">
            <LuSearch aria-hidden="true" />
            <input
              className="commandMenuInput"
              type="text"
              role="combobox"
              aria-label="Search pages, actions, papers, authors, institutions"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={commands.length ? optionId(activeIndex) : undefined}
              placeholder="Type a page, action, paper, author…"
              autoComplete="off"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
            />
          </div>
          <div id={listId} role="listbox" aria-label="Results" className="commandMenuList">
            {groups.map((group) => (
              <div key={group} role="group" aria-label={group} className="commandMenuGroup">
                <div className="commandMenuGroupLabel" aria-hidden="true">{group}</div>
                {commands.map((c, i) => c.group === group && (
                  <div
                    key={optionId(i)}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    className={"commandMenuItem" + (i === activeIndex ? " commandMenuItemActive" : "")}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(c)}
                  >
                    {c.label}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="commandMenuStatus" role="status">
            {searching ? "Searching…" : commands.length === 0 ? "No results" : ""}
          </p>
        </>
      )}
    </dialog>
  );
}
