export type AppearanceMode = "dark" | "light";

const THEME_KEY = "crystal_heimdall_terminal_theme";
const THEME_COLORS: Record<AppearanceMode, string> = {
  dark: "#000000",
  light: "#eef2f8",
};

function normalizeMode(raw: string | null): AppearanceMode {
  if (raw === "light" || raw === "paper-light") {
    return "light";
  }
  return "dark";
}

export function getAppearanceMode(): AppearanceMode {
  if (typeof window === "undefined") return "dark";
  const raw = localStorage.getItem(THEME_KEY);
  const mode = normalizeMode(raw);
  if (raw && raw !== mode) {
    localStorage.setItem(THEME_KEY, mode);
  }
  return mode;
}

export function setAppearanceMode(mode: AppearanceMode): void {
  if (typeof window === "undefined") return;
  const normalized: AppearanceMode = mode === "light" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, normalized);
  applyThemeToDom(normalized);
}

export function toggleAppearanceMode(): AppearanceMode {
  const next: AppearanceMode = getAppearanceMode() === "dark" ? "light" : "dark";
  setAppearanceMode(next);
  return next;
}

export function applyThemeToDom(mode?: AppearanceMode): void {
  if (typeof document === "undefined") return;
  const targetMode: AppearanceMode = mode ? normalizeMode(mode) : getAppearanceMode();
  document.documentElement.dataset.theme = targetMode;

  if (targetMode === "light") {
    document.documentElement.classList.remove("dark");
  } else {
    document.documentElement.classList.add("dark");
  }

  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", THEME_COLORS[targetMode]);
  }
}

// Backward-compatible aliases for parallel transitions
export type TerminalTheme = AppearanceMode;
export const getActiveTheme = getAppearanceMode;
export const setActiveTheme = setAppearanceMode;
