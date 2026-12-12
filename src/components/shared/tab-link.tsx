import Link from "next/link";
import { cn } from "@/lib/utils";

/** A tab that's a real link (`?tab=`), so each tab has a URL and works without JavaScript. */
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
        "-mb-px border-b-2 py-2 font-semibold",
        current ? "border-ledger" : "text-muted-ink hover:text-foreground border-transparent",
      )}
    >
      {children}
    </Link>
  );
}
