import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import LiquidGlass from "liquid-glass-react";
import { useAuth } from "../../auth/useAuth";
import ThemeToggle from "../../components/layout/ThemeToggle";
import "./home.css";

const HeroGradient = lazy(() => import("./HeroGradient"));

/** Opened from the confirmation email: confirms the address, starts a session and enters the app. */
export default function VerifyEmailPage() {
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
        const message =
          (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message ??
          "This confirmation link is invalid or has expired.";
        setError(Array.isArray(message) ? message.join(" ") : message);
      });
  }, [token, verifyEmail, navigate]);

  return (
    <main className="homePage">
      <Suspense fallback={null}>
        <HeroGradient />
      </Suspense>
      <div className="homeHeroScrim" aria-hidden="true" />

      <section className="homeHero">
        <div className="homeHeroContent">
          <p className="homeEyebrow">OpenAlex-powered bibliometrics</p>
          <h1 className="homeTitle">Insyx: explore research in three dimensions</h1>
        </div>
        <div className="homeThemeToggleWrap">
          <ThemeToggle compact />
        </div>
      </section>

      <aside className="homePanel">
        <LiquidGlass
          className="homePanelCard homePanelCardFixedVerify"
          style={{ position: "absolute", top: "50%", left: "50%" }}
          cornerRadius={20}
          padding="28px"
          blurAmount={0.18}
          saturation={130}
          aberrationIntensity={1}
          elasticity={0}
          mode="standard"
        >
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
        </LiquidGlass>
      </aside>
    </main>
  );
}
