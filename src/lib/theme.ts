// Theme preference: Light, Dark, or follow the device (System).
// Stored in a cookie so the server renders the right theme on the first request (no flash).

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "theme";

/** Cookies are user-controlled, so anything unexpected falls back to "system". */
export function parseTheme(value: string | undefined): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : "system";
}
