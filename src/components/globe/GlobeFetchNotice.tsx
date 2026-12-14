import ErrorState from "../common/ErrorState";
import "./globe-fetch-notice.css";

// Shown when institutions failed to load, so an empty globe isn't mistaken for "no data".
export default function GlobeFetchNotice({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <div className="globeFetchNotice">
      <ErrorState message="Couldn't load institutions." onRetry={onRetry} retrying={retrying} />
    </div>
  );
}
