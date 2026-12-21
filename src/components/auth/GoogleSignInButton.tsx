import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAfterLoginPath } from "../../auth/afterLoginPath";
import { useAuth } from "../../auth/useAuth";
import { useTheme } from "../../theme/useTheme";
import { apiErrorCode, apiErrorMessage } from "../../api/errorMessage";
import { TERMS_REQUIRED } from "../../api/auth";
import "./google-sign-in-button.css";

// Google Identity Services has no npm types package.
type GoogleCredentialResponse = { credential: string };
type GoogleIdentityServices = {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme: "outline" | "filled_black";
          size: "large";
          shape: "rectangular";
          text: "continue_with";
          width: number;
        },
      ) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentityServices;
  }
}

const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let scriptLoadPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptLoadPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Identity Services"));
    document.head.appendChild(script);
  });
  return scriptLoadPromise;
}

// Placeholder client ids from .env.example.
const PLACEHOLDER_PREFIXES = ["not-configured", "your-client-id"];

// Google only accepts its button on https or localhost origins, so elsewhere it would always fail.
// HomePage also uses this to hide the "or continue with" divider.
// eslint-disable-next-line react-refresh/only-export-components
export function isGoogleSignInAvailable(): boolean {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
  return (
    clientId !== "" &&
    !PLACEHOLDER_PREFIXES.some((prefix) => clientId.startsWith(prefix)) &&
    window.isSecureContext
  );
}

type GoogleSignInButtonProps = {
  onError?: (message: string) => void;
  // Register mode passes the terms checkbox (sign-in is refused while false); login mode leaves it out.
  acceptTerms?: boolean;
};

export default function GoogleSignInButton({ onError, acceptTerms }: GoogleSignInButtonProps) {
  const { theme } = useTheme();
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const afterLogin = useAfterLoginPath();
  const buttonRef = useRef<HTMLDivElement>(null);
  const available = isGoogleSignInAvailable();
  // Read at click time, so ticking the box doesn't re-render Google's button.
  const acceptTermsRef = useRef(acceptTerms);
  useEffect(() => {
    acceptTermsRef.current = acceptTerms;
  }, [acceptTerms]);

  useEffect(() => {
    if (!available) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google) return;

        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID as string,
          callback: (response) => {
            if (acceptTermsRef.current === false) {
              onError?.("Please accept the Terms of use and Privacy policy first.");
              return;
            }
            loginWithGoogle(response.credential, acceptTermsRef.current)
              .then(() => navigate(afterLogin, { replace: true }))
              .catch((err) =>
                onError?.(
                  apiErrorCode(err) === TERMS_REQUIRED
                    ? "No Insyx account for this Google account yet. Switch to Register and accept the terms."
                    : apiErrorMessage(err, "Google sign-in failed. Please try again."),
                ),
              );
          },
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: theme === "light" ? "outline" : "filled_black",
          size: "large",
          shape: "rectangular",
          text: "continue_with",
          width: 260,
        });
      })
      .catch(() => onError?.("Couldn't load Google sign-in."));

    return () => {
      cancelled = true;
    };
  }, [available, theme, loginWithGoogle, navigate, onError, afterLogin]);

  if (!available) return null;
  return <div ref={buttonRef} className="googleSignInButton" />;
}
