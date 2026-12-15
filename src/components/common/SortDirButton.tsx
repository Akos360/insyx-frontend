import { LuArrowDownWideNarrow, LuArrowUpNarrowWide } from "react-icons/lu";

// Flips the primary sort's direction; pressed = ascending.
export default function SortDirButton({ dir, onToggle }: { dir: "asc" | "desc"; onToggle: () => void }) {
  const asc = dir === "asc";
  return (
    <button
      type="button"
      className="uiBtn uiBtnSecondary searchSortDirBtn"
      aria-label="Sort ascending"
      aria-pressed={asc}
      title={asc ? "Ascending. Click for descending." : "Descending. Click for ascending."}
      onClick={onToggle}
    >
      {asc ? <LuArrowUpNarrowWide aria-hidden="true" /> : <LuArrowDownWideNarrow aria-hidden="true" />}
    </button>
  );
}
