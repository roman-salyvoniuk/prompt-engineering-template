import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "gamelibrary_theme";
const THEME_EVENT_NAME = "gamelibrary-theme-change";
const DARK_THEME_COLOR = "#0a0a0a";
const LIGHT_THEME_COLOR = "#f7f6f3";

function readInitialTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "light" || saved === "dark") {
    return saved;
  }
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function syncThemeColorMeta(theme: Theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    syncThemeColorMeta(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const handleSync = (event: Event) => {
      const nextTheme = (event as CustomEvent<Theme>).detail;
      if (nextTheme === "light" || nextTheme === "dark") {
        setThemeState(nextTheme);
      }
    };
    window.addEventListener(THEME_EVENT_NAME, handleSync);
    return () => window.removeEventListener(THEME_EVENT_NAME, handleSync);
  }, []);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT_NAME, { detail: newTheme }));
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return {
    theme,
    isDark: theme === "dark",
    toggleTheme,
    setTheme,
  };
}
