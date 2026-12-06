import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAfterLoginPath } from "../../auth/afterLoginPath";
import { useAuth } from "../../auth/useAuth";
import { useTheme } from "../../theme/useTheme";
import "./google-sign-in-button.css";

// Minimal shape used here — Google Identity Services has no npm types package.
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

// Placeholder values shipped in .env.example / used while no real OAuth client exists.
const PLACEHOLDER_PREFIXES = ["not-configured", "your-client-id"];

// Google only accepts its button on https or localhost origins, so on a
// plain-http deployment (or without a real client id) the button would only
// ever fail — HomePage also uses this to hide the "or continue with" divider.
// eslint-disable-next-line react-refresh/only-export-components
export function isGoogleSignInAvailable(): boolean {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";
  return (
    clientId !== "" &&
    !PLACEHOLDER_PREFIXES.some((prefix) => clientId.startsWith(prefix)) &&
    window.isSecureContext
  );
}

function errorMessage(err: unknown): string {
  // Same shape HomePage reads for login/register: NestJS's { message: string | string[] }.
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join(" ");
  return message ?? "Google sign-in failed. Please try again.";
}

type GoogleSignInButtonProps = {
  onError?: (message: string) => void;
};

// Loaded on demand (only mounted on HomePage), matching HeroGradient/GlobePage's lazy-loading.
export default function GoogleSignInButton({ onError }: GoogleSignInButtonProps) {
  const { theme } = useTheme();
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const afterLogin = useAfterLoginPath();
  const buttonRef = useRef<HTMLDivElement>(null);
  const available = isGoogleSignInAvailable();

  useEffect(() => {
    if (!available) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google) return;

        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID as string,
          callback: (response) => {
            loginWithGoogle(response.credential)
              .then(() => navigate(afterLogin, { replace: true }))
              .catch((err) => onError?.(errorMessage(err)));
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
