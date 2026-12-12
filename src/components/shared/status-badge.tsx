import { cn } from "@/lib/utils";

/**
 * A status is always shown as a word plus a colour, never colour alone.
 * Features decide which tone a status gets (e.g. Overdue → "alert").
 */
export type BadgeTone = "positive" | "alert" | "warning" | "neutral" | "strong";

// Tints are mixed with paper, not transparent, so a badge has the same (AA-checked)
// contrast on any surface, including the manila folder. The border, in the badge's own
// colour, keeps its shape visible where the tint alone is faint.
const TONES: Record<BadgeTone, string> = {
  positive: "text-ledger bg-[color-mix(in_srgb,var(--ledger)_12%,var(--paper))]",
  alert: "text-red-ink bg-[color-mix(in_srgb,var(--red-ink)_12%,var(--paper))]",
  warning: "text-amber-ink bg-[color-mix(in_srgb,var(--amber-ink)_12%,var(--paper))]",
  neutral: "text-muted-ink bg-[color-mix(in_srgb,var(--muted-ink)_12%,var(--paper))]",
  strong: "text-foreground bg-[color-mix(in_srgb,var(--ink)_10%,var(--paper))]",
};

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-sm border border-[color-mix(in_srgb,currentColor_55%,var(--paper))] px-2 py-1 text-[13px] leading-none font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
