import { api } from "./client";

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  affiliation: string | null;
};

export type ProfileUpdate = {
  name?: string;
  email?: string;
  affiliation?: string;
  currentPassword?: string;
  newPassword?: string;
};

export type Credentials = {
  email: string;
  password: string;
  // Honeypot; see HomePage's hidden field.
  website?: string;
};

// Name is optional; the backend trims it and caps it at 100 characters.
export type RegisterInput = Credentials & { name?: string; acceptTerms: true };

export type RegisterResult = { verificationRequired: true; email: string };

// The backend emails a verification link and starts no session yet.
export async function register(credentials: RegisterInput): Promise<RegisterResult> {
  const { data } = await api.post<RegisterResult>("/auth/register", credentials);
  return data;
}

// 403 error code when a password login hits an unverified email.
export const EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED";

// 400 error code when a Google login would create a new account without accepted terms.
export const TERMS_REQUIRED = "TERMS_REQUIRED";

export async function verifyEmail(token: string): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/verify-email", { token });
  return data;
}

export async function resendVerification(email: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>("/auth/resend-verification", { email });
  return data;
}

export async function login(credentials: Credentials): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/login", credentials);
  return data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout");
}

// Revokes every refresh token, so all devices are signed out.
export async function logoutAll(): Promise<void> {
  await api.post("/auth/logout-all");
}

// `confirmation` is the password, or the email for Google-only accounts.
export async function deleteAccount(confirmation: string): Promise<void> {
  await api.delete("/users/me", { data: { password: confirmation, email: confirmation } });
}

export async function me(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>("/auth/me");
  return data;
}

export async function forgotPassword(email: string, website?: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>("/auth/forgot-password", { email, website });
  return data;
}

export async function resetPassword(token: string, newPassword: string): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/reset-password", { token, newPassword });
  return data;
}

// acceptTerms only matters when this sign-in creates the account.
export async function googleLogin(idToken: string, acceptTerms?: boolean): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/google", { idToken, acceptTerms });
  return data;
}

// The account and its researches as a JSON file (GDPR access/export).
export async function exportMyData(): Promise<Blob> {
  const { data } = await api.get<Blob>("/users/me/export", { responseType: "blob" });
  return data;
}

export async function updateProfile(update: ProfileUpdate): Promise<AuthUser> {
  const { data } = await api.patch<AuthUser>("/auth/me", update);
  return data;
}
