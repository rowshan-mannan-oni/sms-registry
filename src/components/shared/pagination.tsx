import Link from "next/link";
import { cn } from "@/lib/utils";

type Props = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  /** Builds the link for a page, keeping the current search and filters. */
  hrefFor: (page: number) => string;
};

/** "1–20 of 142" with previous / next links. Plain links: bookmarkable, no JavaScript. */
export function Pagination({ page, pageCount, total, pageSize, hrefFor }: Props) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-4">
      <p className="text-muted-ink tabular-nums">
        {first}–{last} of {total}
      </p>
      <div className="flex gap-2">
        <PageLink href={page > 1 ? hrefFor(page - 1) : undefined} label="Previous page">
          Previous
        </PageLink>
        <PageLink href={page < pageCount ? hrefFor(page + 1) : undefined} label="Next page">
          Next
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({ href, label, children }: { href?: string; label: string; children: string }) {
  const className = cn(
    "border-border inline-flex h-9 items-center rounded-lg border px-3 font-semibold max-sm:h-11",
    href ? "hover:bg-hover" : "text-muted-ink opacity-50",
  );
  return href ? (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  ) : (
    <span aria-disabled className={className}>
      {children}
    </span>
  );
}
