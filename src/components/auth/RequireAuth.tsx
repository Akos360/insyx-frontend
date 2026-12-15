import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { PageLoading } from "../common/PageState";

// The login page sends the user back to the requested page afterwards.
export default function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoading label="Checking your session" />;
  if (!user) return <Navigate to="/" replace state={{ from: location.pathname + location.search }} />;

  return <Outlet />;
}
