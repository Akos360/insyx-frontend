import { createContext } from "react";
import type { AuthUser, Credentials, ProfileUpdate, RegisterResult } from "../api/auth";

export type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: Credentials) => Promise<void>;
  register: (credentials: Credentials) => Promise<RegisterResult>;
  verifyEmail: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: (confirmation: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
