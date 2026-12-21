import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GoogleSignInButton from "./GoogleSignInButton";
import { useAuth } from "../../auth/useAuth";
import { useTheme } from "../../theme/useTheme";
import type { AuthContextValue } from "../../auth/auth-context";
import type { ThemeContextValue } from "../../theme/theme-context";

vi.mock("../../auth/useAuth");
vi.mock("../../theme/useTheme");

const REAL_ID = "1234-abc.apps.googleusercontent.com";
const loginWithGoogle = vi.fn();
const initialize = vi.fn();
const renderButton = vi.fn();

function renderButtonWith(clientId: string, secure: boolean, onError = vi.fn(), acceptTerms?: boolean) {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", clientId);
  vi.stubGlobal("isSecureContext", secure);
  const result = render(
    <MemoryRouter>
      <GoogleSignInButton onError={onError} acceptTerms={acceptTerms} />
    </MemoryRouter>,
  );
  return { ...result, onError };
}

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({ loginWithGoogle } as unknown as AuthContextValue);
  vi.mocked(useTheme).mockReturnValue({ theme: "dark" } as unknown as ThemeContextValue);
  // Pretend Google Identity Services already loaded, so no <script> fetch happens.
  window.google = { accounts: { id: { initialize, renderButton } } };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  delete window.google;
});

describe("GoogleSignInButton", () => {
  it.each(["", "not-configured.apps.googleusercontent.com", "your-client-id.apps.googleusercontent.com"])(
    "renders nothing for placeholder client id %j",
    (clientId) => {
      const { container } = renderButtonWith(clientId, true);
      expect(container).toBeEmptyDOMElement();
      expect(initialize).not.toHaveBeenCalled();
    },
  );

  it("renders nothing in an insecure (plain-http) context", () => {
    const { container } = renderButtonWith(REAL_ID, false);
    expect(container).toBeEmptyDOMElement();
    expect(initialize).not.toHaveBeenCalled();
  });

  it("renders Google's button with a real client id in a secure context", async () => {
    const { container } = renderButtonWith(REAL_ID, true);
    expect(container.querySelector(".googleSignInButton")).not.toBeNull();
    await waitFor(() => expect(renderButton).toHaveBeenCalled());
    expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: REAL_ID }));
  });

  it("sends the ID token to the backend and surfaces the backend's error message", async () => {
    loginWithGoogle.mockRejectedValue({ response: { data: { message: "Google account email is not verified" } } });
    const { onError } = renderButtonWith(REAL_ID, true);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    initialize.mock.calls[0][0].callback({ credential: "the-id-token" });

    expect(loginWithGoogle).toHaveBeenCalledWith("the-id-token", undefined);
    await waitFor(() => expect(onError).toHaveBeenCalledWith("Google account email is not verified"));
  });

  it("tells a login without an account to register first (TERMS_REQUIRED)", async () => {
    loginWithGoogle.mockRejectedValue({ response: { data: { message: "Terms required", code: "TERMS_REQUIRED" } } });
    const { onError } = renderButtonWith(REAL_ID, true);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    initialize.mock.calls[0][0].callback({ credential: "the-id-token" });

    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        "No Insyx account for this Google account yet. Switch to Register and accept the terms.",
      ),
    );
  });

  it("refuses a register-mode sign-in until the terms are accepted", async () => {
    const { onError } = renderButtonWith(REAL_ID, true, vi.fn(), false);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    initialize.mock.calls[0][0].callback({ credential: "the-id-token" });

    expect(loginWithGoogle).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith("Please accept the Terms of use and Privacy policy first.");
  });

  it("sends the accepted terms in register mode", async () => {
    loginWithGoogle.mockResolvedValue(undefined);
    renderButtonWith(REAL_ID, true, vi.fn(), true);
    await waitFor(() => expect(initialize).toHaveBeenCalled());

    initialize.mock.calls[0][0].callback({ credential: "the-id-token" });

    expect(loginWithGoogle).toHaveBeenCalledWith("the-id-token", true);
  });
});
