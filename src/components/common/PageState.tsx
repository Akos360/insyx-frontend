import ErrorState from "./ErrorState";
import "./page-state.css";

// Thin indeterminate bar for a page (or session check) still loading.
export function PageLoading({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="uiProgress" role="status" aria-busy="true" aria-label={label}>
      <div className="uiProgressBar" />
    </div>
  );
}

// Detail page with no data: a failed request may be for an item that exists, so only a successful empty response is "not found".
export function DetailUnavailable({
  noun,
  isError,
  onRetry,
  retrying,
}: {
  noun: string;
  isError: boolean;
  onRetry: () => void;
  retrying: boolean;
}) {
  if (isError) return <ErrorState message={`Couldn't load this ${noun}.`} onRetry={onRetry} retrying={retrying} />;
  return <p className="pageStateText">{noun.charAt(0).toUpperCase() + noun.slice(1)} not found.</p>;
}
