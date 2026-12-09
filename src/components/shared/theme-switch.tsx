"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Browser side effects, kept outside the component (React components must not mutate globals). */
export function applyTheme(theme: Theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

/** Light / Dark / System. Applies instantly, and saves a cookie so the server renders it next time. */
export function ThemeSwitch({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);

  function choose(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="bg-background inline-flex overflow-hidden rounded-lg border"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={theme === option.value}
          onClick={() => choose(option.value)}
          className={cn(
            "text-muted-foreground h-9 border-r px-3.5 text-sm font-semibold last:border-r-0 max-sm:h-11",
            "focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2",
            theme === option.value &&
              "bg-shelf text-foreground shadow-[inset_0_-2px_var(--ledger)]",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
