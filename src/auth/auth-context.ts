import { createContext } from "react";
import type { AuthUser, Credentials, ProfileUpdate, RegisterInput, RegisterResult } from "../api/auth";

export type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: Credentials) => Promise<void>;
  register: (input: RegisterInput) => Promise<RegisterResult>;
  verifyEmail: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: (confirmation: string) => Promise<void>;
  loginWithGoogle: (idToken: string, acceptTerms?: boolean) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
