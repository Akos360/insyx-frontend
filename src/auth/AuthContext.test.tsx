import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth";
import * as authApi from "../api/auth";

vi.mock("../api/auth");

function Consumer() {
  const { user, loading, login, register, logout, loginWithGoogle, resetPassword, updateProfile } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user ? user.email : "none"}</span>
      <button onClick={() => login({ email: "a@b.com", password: "pw" })}>login</button>
      <button onClick={() => register({ email: "a@b.com", password: "pw", name: "Ada", acceptTerms: true })}>register</button>
      <button onClick={() => logout()}>logout</button>
      <button onClick={() => loginWithGoogle("a-google-id-token", true)}>google</button>
      <button onClick={() => resetPassword("a-reset-token", "new-password")}>reset</button>
      <button onClick={() => updateProfile({ name: "New Name" })}>update</button>
    </div>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("starts loading, then hydrates the user from /auth/me on mount", async () => {
    vi.mocked(authApi.me).mockResolvedValue({ id: "1", email: "person@example.com", name: null, affiliation: null });

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    expect(screen.getByTestId("loading")).toHaveTextContent("true");

    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("user")).toHaveTextContent("person@example.com");
  });

  it("stays logged out when /auth/me rejects (no session cookie)", async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error("401"));

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });

  it("login() sets the user from the response", async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error("401"));
    vi.mocked(authApi.login).mockResolvedValue({ id: "2", email: "logged-in@example.com", name: null, affiliation: null });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));

    await user.click(screen.getByText("login"));
    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("logged-in@example.com"));
  });

  it("register() does not sign in until the email is verified", async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error("401"));
    vi.mocked(authApi.register).mockResolvedValue({ verificationRequired: true, email: "new@example.com" });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));

    await user.click(screen.getByText("register"));
    await waitFor(() =>
      expect(authApi.register).toHaveBeenCalledWith({ email: "a@b.com", password: "pw", name: "Ada", acceptTerms: true }),
    );
    expect(screen.getByTestId("user")).toHaveTextContent("none");
  });

  it("logout() clears the user", async () => {
    vi.mocked(authApi.me).mockResolvedValue({ id: "1", email: "person@example.com", name: null, affiliation: null });
    vi.mocked(authApi.logout).mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("person@example.com"));

    await user.click(screen.getByText("logout"));
    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("none"));
  });

  it("loginWithGoogle() sets the user from the response", async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error("401"));
    vi.mocked(authApi.googleLogin).mockResolvedValue({ id: "4", email: "google-user@example.com", name: null, affiliation: null });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));

    await user.click(screen.getByText("google"));
    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("google-user@example.com"));
    expect(authApi.googleLogin).toHaveBeenCalledWith("a-google-id-token", true);
  });

  it("resetPassword() sets the user from the response", async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error("401"));
    vi.mocked(authApi.resetPassword).mockResolvedValue({ id: "5", email: "reset-user@example.com", name: null, affiliation: null });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));

    await user.click(screen.getByText("reset"));
    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("reset-user@example.com"));
    expect(authApi.resetPassword).toHaveBeenCalledWith("a-reset-token", "new-password");
  });

  it("updateProfile() sets the user from the response", async () => {
    vi.mocked(authApi.me).mockResolvedValue({ id: "1", email: "person@example.com", name: null, affiliation: null });
    vi.mocked(authApi.updateProfile).mockResolvedValue({ id: "1", email: "person@example.com", name: "New Name", affiliation: null });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));

    await user.click(screen.getByText("update"));
    await waitFor(() => expect(authApi.updateProfile).toHaveBeenCalledWith({ name: "New Name" }));
  });
});
