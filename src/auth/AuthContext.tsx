import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import * as authApi from "../api/auth";
import type { AuthUser, Credentials, RegisterInput } from "../api/auth";
import { AuthContext } from "./auth-context";
import { SESSION_EXPIRED_EVENT } from "./afterLoginPath";

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // True until /auth/me resolves: the httpOnly cookie can't be read, so that is the only session check.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authApi
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (credentials: Credentials) => {
    const loggedInUser = await authApi.login(credentials);
    setUser(loggedInUser);
  }, []);

  // No session yet: the account is usable once its email link is opened (verifyEmail below).
  const register = useCallback((input: RegisterInput) => authApi.register(input), []);

  const verifyEmail = useCallback(async (token: string) => {
    const verifiedUser = await authApi.verifyEmail(token);
    setUser(verifiedUser);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await authApi.logoutAll();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async (confirmation: string) => {
    await authApi.deleteAccount(confirmation);
    setUser(null);
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string, acceptTerms?: boolean) => {
    const loggedInUser = await authApi.googleLogin(idToken, acceptTerms);
    setUser(loggedInUser);
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    const resetUser = await authApi.resetPassword(token, newPassword);
    setUser(resetUser);
  }, []);

  const updateProfile = useCallback(async (update: authApi.ProfileUpdate) => {
    const updatedUser = await authApi.updateProfile(update);
    setUser(updatedUser);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, verifyEmail, logout, logoutAll, deleteAccount, loginWithGoogle, resetPassword, updateProfile }),
    [user, loading, login, register, verifyEmail, logout, logoutAll, deleteAccount, loginWithGoogle, resetPassword, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
