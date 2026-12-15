import { useEffect } from "react";

// Pages deeper in the tree run their effect after the Navbar's route title, so a detail page's name wins.
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Insyx` : "Insyx";
  }, [title]);
}
