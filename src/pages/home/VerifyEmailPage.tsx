import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { apiErrorMessage } from "../../api/errorMessage";
import AuthLayout from "./AuthLayout";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

// Opened from the confirmation email: confirms the address, starts a session and enters the app.
export default function VerifyEmailPage() {
  useDocumentTitle("Confirm email");
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [error, setError] = useState<string | null>(token ? null : "This confirmation link is missing its token.");
  // The token is single-use: StrictMode's double effect run must not send it twice.
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    verifyEmail(token)
      .then(() => navigate("/explore", { replace: true }))
      .catch((err) => {
        setError(apiErrorMessage(err, "This confirmation link is invalid or has expired."));
      });
  }, [token, verifyEmail, navigate]);

  return (
    <AuthLayout>
          <p className="homePanelLabel">Confirm email</p>
          <h2 className="homeFormTitle">{error ? "Link not valid" : "Confirming your email…"}</h2>
          {error ? (
            <>
              <p className="homeError" role="alert">{error}</p>
              <p className="homeSwitchText">
                Log in to get a new link sent: <Link to="/" className="homeSwitchButton">Back to login</Link>
              </p>
            </>
          ) : null}
    </AuthLayout>
  );
}
