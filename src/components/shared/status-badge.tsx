import { cn } from "@/lib/utils";

/**
 * A status is always shown as a word plus a colour, never colour alone.
 * Features decide which tone a status gets (e.g. Overdue → "alert").
 */
export type BadgeTone = "positive" | "alert" | "warning" | "neutral" | "strong";

const TONES: Record<BadgeTone, string> = {
  positive: "text-ledger bg-ledger/12",
  alert: "text-red-ink bg-red-ink/12",
  warning: "text-amber-ink bg-amber-ink/12",
  neutral: "text-muted-ink bg-muted-ink/12",
  strong: "text-foreground bg-foreground/10",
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
        "inline-block rounded-sm px-2 py-1 text-[13px] leading-none font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
