import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * A tab that's a real link (`?tab=`), so each tab has a URL and works without JavaScript.
 * Put tabs in a `TabBar`: its line is drawn inside it, so the active underline covers it
 * without spilling out (which would make a scrolling bar show a scrollbar).
 */
export function TabLink({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "shrink-0 border-b-2 py-2 font-semibold whitespace-nowrap",
        current ? "border-ledger" : "text-muted-ink hover:text-foreground border-transparent",
      )}
    >
      {children}
    </Link>
  );
}

/** The row of tabs: scrolls sideways on narrow screens rather than wrapping. */
export function TabBar({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="flex gap-x-6 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_var(--border)]"
    >
      {children}
    </nav>
  );
}
