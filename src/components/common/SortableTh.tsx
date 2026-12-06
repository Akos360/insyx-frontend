import type { ReactNode } from "react";
import { LuChevronUp, LuChevronDown, LuArrowUpDown } from "react-icons/lu";
import { sortPriority, type SortSpec } from "../../utils/multiSort";

const DEFAULT_TITLE = "Click to sort. Shift+click to add another sort column.";

function SortIcon({ priority, dir, showBadge }: { priority: number; dir: "asc" | "desc"; showBadge: boolean }) {
  if (priority === 0) return <LuArrowUpDown className="searchSortIdle" aria-hidden="true" />;
  return (
    <span className="searchSortWrap">
      {dir === "asc"
        ? <LuChevronUp className="searchSortActive" aria-hidden="true" />
        : <LuChevronDown className="searchSortActive" aria-hidden="true" />}
      {showBadge && <sup className="searchSortBadge">{priority}</sup>}
    </span>
  );
}

/**
 * Sortable list-table header (Search/Authors/Institutions). A real <button>
 * so it's keyboard-reachable; Shift+click — or Shift+Enter — adds the column
 * as an extra sort key instead of replacing the sort (see toggleSort).
 * aria-sort only on the primary sort column, per ARIA ("one header at a time").
 */
export default function SortableTh<K extends string>({
  sortKey,
  sorts,
  onSort,
  className,
  title = DEFAULT_TITLE,
  children,
}: {
  sortKey: K;
  sorts: SortSpec<K>[];
  onSort: (key: K, shiftKey: boolean) => void;
  className: string;
  title?: string;
  children: ReactNode;
}) {
  const priority = sortPriority(sorts, sortKey);
  const dir = sorts.find((s) => s.key === sortKey)?.dir ?? "desc";
  return (
    <th className={className} aria-sort={priority === 1 ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        className="searchSortBtn"
        title={title}
        onClick={(e) => onSort(sortKey, e.shiftKey)}
        onKeyDown={(e) => {
          // A keyboard-triggered click doesn't reliably carry shiftKey across browsers.
          if (e.key === "Enter" && e.shiftKey) {
            e.preventDefault();
            onSort(sortKey, true);
          }
        }}
      >
        {children}
        <SortIcon priority={priority} dir={dir} showBadge={sorts.length > 1} />
      </button>
    </th>
  );
}
