import { Link, useLocation, useNavigate } from "react-router-dom";
import { LuArrowLeft } from "react-icons/lu";

type BackLinkProps = {
  // Fixed destination. Omit to go back in browser history (e.g. a paper opened from search).
  to?: string;
  // With `to` omitted: where to go when the page was opened directly, with no in-app history.
  fallback?: string;
  label: string;
};

export default function BackLink({ to, fallback, label }: BackLinkProps) {
  const navigate = useNavigate();
  // "default" is the key of the first entry the app loaded on, so there is nothing in-app to go back to.
  const { key } = useLocation();
  const target = to ?? (key === "default" ? fallback : undefined);

  const content = (
    <>
      <LuArrowLeft aria-hidden="true" />
      <span>{label}</span>
    </>
  );

  if (target) {
    return (
      <Link to={target} className="uiBackLink">
        {content}
      </Link>
    );
  }

  return (
    <button type="button" className="uiBackLink" onClick={() => navigate(-1)}>
      {content}
    </button>
  );
}
