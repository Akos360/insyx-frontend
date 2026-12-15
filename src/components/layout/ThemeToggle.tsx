import { useTheme } from "../../theme/useTheme";
import "./theme-toggle.css";

// Flips the resolved theme into an explicit Light/Dark choice; "System" is restored from Settings.
export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";
  const label = `Switch to ${isLight ? "dark" : "light"} mode`;

  return (
    <button type="button" className="themeToggle" onClick={toggleTheme} aria-label={label} title={label}>
      <span className="themeToggleTrack" aria-hidden="true">
        <span className={isLight ? "themeToggleThumb themeToggleThumbLight" : "themeToggleThumb"} />
      </span>
    </button>
  );
}
