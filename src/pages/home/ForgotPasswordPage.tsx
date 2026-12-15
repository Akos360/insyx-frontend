import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../../api/auth";
import { apiErrorMessage } from "../../api/errorMessage";
import AuthLayout from "./AuthLayout";
import HoneypotField from "../../components/auth/HoneypotField";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

export default function ForgotPasswordPage() {
  useDocumentTitle("Forgot password");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await forgotPassword(email, website);
      // Backend returns the same response whether or not the email is registered (no enumeration).
      setSubmitted(true);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
          <p className="homePanelLabel">Reset password</p>
          <h2 className="homeFormTitle">Forgot your password?</h2>

          {submitted ? (
            <>
              <p className="homeDescription" style={{ margin: "0 0 22px" }}>
                If that email is registered, a reset link has been sent.
              </p>
              <p className="homeSwitchText">
                <Link to="/" className="homeSwitchButton">Back to login</Link>
              </p>
            </>
          ) : (
            <form className="homeForm" onSubmit={handleSubmit}>
              <label className="homeField">
                <span className="homeFieldLabel">Email</span>
                <input
                  type="email"
                  name="email"
                  className="homeInput"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              <HoneypotField value={website} onChange={setWebsite} />

              {error ? <p className="homeError">{error}</p> : null}

              <button type="submit" className="homeCta" disabled={submitting}>
                {submitting ? "Please wait…" : "Send reset link"}
              </button>

              <p className="homeSwitchText">
                <Link to="/" className="homeSwitchButton">Back to login</Link>
              </p>
            </form>
          )}
    </AuthLayout>
  );
}
