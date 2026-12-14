import { createContext } from "react";

export type Theme = "dark" | "light";
export type ThemePreference = Theme | "system";

export type ThemeContextValue = {
  // Applied theme, with "system" resolved.
  theme: Theme;
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);
