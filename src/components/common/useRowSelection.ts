import { useState } from "react";

/**
 * Checkbox selection of table rows, kept across result pages.
 * Stores each row's label too, so the selection can be added to a research without refetching.
 */
export function useRowSelection() {
  const [selected, setSelected] = useState<Map<string, string>>(new Map());

  function toggle(id: string, label: string) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, label);
      return next;
    });
  }

  /** Header checkbox: select every row on this page, or unselect them if all already are. */
  function togglePage(rows: { id: string; label: string }[]) {
    setSelected((prev) => {
      const next = new Map(prev);
      const all = rows.length > 0 && rows.every((r) => next.has(r.id));
      for (const r of rows) {
        if (all) next.delete(r.id);
        else next.set(r.id, r.label);
      }
      return next;
    });
  }

  return { selected, toggle, togglePage, clear: () => setSelected(new Map()) };
}
