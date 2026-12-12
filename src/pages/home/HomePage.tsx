import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import GoogleSignInButton, { isGoogleSignInAvailable } from "../../components/auth/GoogleSignInButton";
import { useAuth } from "../../auth/useAuth";
import { useAfterLoginPath } from "../../auth/afterLoginPath";
import { EMAIL_NOT_VERIFIED, resendVerification } from "../../api/auth";
import AuthLayout from "./AuthLayout";
import PasswordInput from "../../components/common/PasswordInput";

export default function HomePage() {
  const navigate = useNavigate();
  const { user, loading, login, register } = useAuth();
  const afterLogin = useAfterLoginPath();
  const [mode, setMode] = useState<"login" | "register">("login");
  const isRegister = mode === "register";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [website, setWebsite] = useState(""); // honeypot — real users never fill this
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Success/info text (e.g. "check your inbox"), shown where errors go.
  const [notice, setNotice] = useState<string | null>(null);
  // Set when login is refused for an unverified email: offers a new link.
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  async function handleResend() {
    if (!unverifiedEmail) return;
    setError(null);
    await resendVerification(unverifiedEmail).catch(() => undefined);
    setUnverifiedEmail(null);
    setNotice(`A new confirmation link was sent to ${unverifiedEmail}.`);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setUnverifiedEmail(null);

    if (isRegister && password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setSubmitting(true);
    try {
      const credentials = { email, password, website };
      if (isRegister) {
        const result = await register(credentials);
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setNotice(`Almost done: open the link we sent to ${result.email} to activate your account.`);
        return;
      }
      await login(credentials);
      navigate(afterLogin, { replace: true });
    } catch (err) {
      const data = (err as { response?: { data?: { message?: string | string[]; code?: string } } })?.response?.data;
      if (data?.code === EMAIL_NOT_VERIFIED) setUnverifiedEmail(email);
      const message = data?.message ?? "Something went wrong. Please try again.";
      setError(Array.isArray(message) ? message.join(" ") : message);
    } finally {
      setSubmitting(false);
    }
  }

  // Already logged in: this page is only the login screen, so go straight in.
  if (!loading && user) return <Navigate to={afterLogin} replace />;

  return (
    <AuthLayout>
          <p className="homePanelLabel">{isRegister ? "Register" : "Login"}</p>
          <h2 className="homeFormTitle">
            {isRegister ? "Create your account" : "Welcome back"}
          </h2>

          <form className="homeForm" onSubmit={handleSubmit}>
            <label className="homeField">
              <span className="homeFieldLabel">Email</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                className="homeInput"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="homeField">
              <span className="homeFieldLabel">
                Password
                {isRegister ? null : (
                  <Link to="/forgot-password" className="homeForgotLink">Forgot password?</Link>
                )}
              </span>
              <PasswordInput
                name="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                className="homeInput"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isRegister ? 10 : undefined}
                required
              />
            </label>

            {isRegister ? (
              <label className="homeField">
                <span className="homeFieldLabel">Confirm Password</span>
                <PasswordInput
                  name="confirmPassword"
                  autoComplete="new-password"
                  className="homeInput"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </label>
            ) : null}

            <label className="homeHoneypot" aria-hidden="true">
              Website
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>

            {error ? <p className="homeError" role="alert">{error}</p> : null}
            {unverifiedEmail ? (
              <button type="button" className="homeSwitchButton" onClick={handleResend}>
                Send a new confirmation link
              </button>
            ) : null}
            {notice ? <p className="homeNotice" role="status">{notice}</p> : null}

            <button type="submit" className="homeCta" disabled={submitting}>
              {submitting ? "Please wait…" : isRegister ? "Register" : "Login"}
            </button>
          </form>

          {isGoogleSignInAvailable() ? (
            <>
              <div className="homeDivider">
                <span>or continue with</span>
              </div>
              <GoogleSignInButton onError={setError} />
            </>
          ) : null}

          <p className="homeSwitchText">
            {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              className="homeSwitchButton"
              onClick={() => {
                setMode(isRegister ? "login" : "register");
                setError(null);
                setNotice(null);
                setUnverifiedEmail(null);
              }}
            >
              {isRegister ? "Login" : "Register"}
            </button>
          </p>
    </AuthLayout>
  );
}
