"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { isActiveLink } from "./active-link";

export type NavItem = {
  href: string;
  label: string;
  /** Other sections that count as this one, e.g. assessments under "My modules". */
  also?: readonly string[];
};

type Props = {
  items: readonly NavItem[];
  /** sidebar: stacked; row: desktop top links; tabs: phone bottom bar. */
  layout: "sidebar" | "row" | "tabs";
  /** Called after a link is chosen, e.g. to close the mobile menu. */
  onNavigate?: () => void;
};

export function NavLinks({ items, layout, onNavigate }: Props) {
  const pathname = usePathname();

  return (
    <ul
      className={cn(
        layout === "sidebar" && "flex flex-col gap-0.5",
        layout === "row" && "flex gap-1",
        layout === "tabs" && "grid auto-cols-fr grid-flow-col",
      )}
    >
      {items.map((item) => {
        const active = [item.href, ...(item.also ?? [])].some((href) =>
          isActiveLink(pathname, href),
        );
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-muted-ink hover:text-foreground flex items-center font-semibold",
                "focus-visible:outline-ring focus-visible:outline-2",
                layout !== "tabs" && "hover:bg-hover h-9 rounded-lg px-3 max-sm:h-11",
                layout === "tabs" && "h-14 justify-center text-[13px]",
                active && layout !== "tabs" && "bg-manila text-foreground hover:bg-manila",
                active && layout === "tabs" && "text-foreground shadow-[inset_0_2px_var(--ledger)]",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
