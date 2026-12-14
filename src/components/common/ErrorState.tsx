import "./ErrorState.css";

// For failed loads only; never show "not found" here, since the item may exist.
export default function ErrorState({
  message = "Couldn't load the data.",
  onRetry,
  retrying = false,
}: {
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div className="errorState" role="alert">
      <p className="errorStateText">{message}</p>
      {onRetry && (
        <button type="button" className="uiBtn uiBtnSecondary" onClick={onRetry} disabled={retrying}>
          {retrying ? "Retrying…" : "Retry"}
        </button>
      )}
    </div>
  );
}
