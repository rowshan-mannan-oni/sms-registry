import Link from "next/link";
import { Children, type ReactNode } from "react";
import { DASHBOARD_LIST_SIZE } from "@/lib/config";

/**
 * A to-do list (dashboard, module overview): the first few rows, and a "Show all" link
 * when there are more, so a busy term can't make an endless page. The heading has the
 * full count.
 */
export function Section({
  id,
  title,
  total,
  empty,
  open,
  base,
  children,
}: {
  id: string;
  title: string;
  total: number;
  empty: string;
  /** The list opened in full (`?show=`), if any. */
  open?: string;
  /** The page the list is on, without a query: "Show all" adds `?show=<id>` to it. */
  base: string;
  children: ReactNode;
}) {
  const rows = Children.toArray(children);
  const expanded = open === id;
  return (
    <section aria-labelledby={`${id}-heading`} className="flex min-w-0 flex-col gap-2">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {title} <span className="text-muted-ink font-normal tabular-nums">({total})</span>
      </h2>
      {total === 0 ? (
        <p className="text-muted-ink border-border border-y py-3">{empty}</p>
      ) : (
        <ul className="divide-border border-border divide-y border-y">
          {expanded ? rows : rows.slice(0, DASHBOARD_LIST_SIZE)}
        </ul>
      )}
      {rows.length > DASHBOARD_LIST_SIZE && (
        <Link
          href={expanded ? `${base}#${id}-heading` : `${base}?show=${id}#${id}-heading`}
          className="text-ledger inline-flex min-h-11 w-fit items-center font-semibold underline-offset-4 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${total}`}
        </Link>
      )}
    </section>
  );
}

/** One item: the whole row is the link's target, details on a second line. */
export function Row({
  href,
  title,
  detail,
  aside,
}: {
  href: string;
  title: string;
  detail: (string | false | null)[];
  aside: ReactNode;
}) {
  return (
    <li className="hover:bg-hover relative flex items-start justify-between gap-4 px-1 py-2.5">
      <div className="min-w-0">
        {/* The link's ::after covers the row, so the row is one big target. */}
        <Link
          href={href}
          className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
        >
          {title}
        </Link>
        <p className="text-muted-ink text-[14px]">{detail.filter(Boolean).join(", ")}</p>
      </div>
      <div className="shrink-0 text-right tabular-nums">{aside}</div>
    </li>
  );
}
