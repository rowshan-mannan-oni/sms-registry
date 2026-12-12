import Link from "next/link";
import { CursorPagination } from "@/components/shared/pagination";
import { dueWording } from "@/features/assessments/display";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationView, Reminder } from "../queries";
import { LiveRefresh } from "./live-refresh";
import { MarkAllRead } from "./mark-all-read";

type Props = {
  reminders: Reminder[];
  notifications: NotificationView[];
  newestHref?: string;
  olderHref?: string;
};

/**
 * Reminders first (they go away when done), then notifications newest first. Opening one
 * goes through `/api/notifications/:id/open`, which marks it read on the way.
 */
export function NotificationList({ reminders, notifications, newestHref, olderHref }: Props) {
  const now = new Date();
  const anyUnread = notifications.some((n) => n.unread);
  return (
    <div className="flex flex-col gap-8">
      <LiveRefresh />
      {reminders.length > 0 && (
        <section aria-labelledby="reminders-heading" className="flex flex-col gap-2">
          <h2 id="reminders-heading" className="text-lg font-semibold">
            Reminders{" "}
            <span className="text-muted-ink font-normal tabular-nums">({reminders.length})</span>
          </h2>
          <ul className="divide-border border-border divide-y border-y">
            {reminders.map((r) => (
              <li key={r.id} className="hover:bg-hover relative px-1 py-3">
                {/* The link's ::after covers the row, so the row is one big target. */}
                <Link
                  href={r.href}
                  className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
                >
                  {r.kind === "due"
                    ? `${r.title}: ${dueWording(r.deadline, now).toLowerCase()}, not handed in yet`
                    : `${r.title}: ${r.unmarked} to mark`}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="notifications-heading" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="notifications-heading" className="text-lg font-semibold">
            Notifications
          </h2>
          {anyUnread && <MarkAllRead />}
        </div>
        {notifications.length === 0 ? (
          <p className="text-muted-ink border-border border-y py-3">Nothing yet.</p>
        ) : (
          <ul className="divide-border border-border divide-y border-y">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={cn(
                  "hover:bg-hover relative flex items-start gap-3 px-1 py-3",
                  !n.unread && "text-muted-ink",
                )}
              >
                <span
                  aria-hidden
                  className={cn("mt-2 size-2 shrink-0 rounded-full", n.unread && "bg-ledger")}
                />
                <div className="min-w-0">
                  {/* Plain <a>: the open route is an API redirect, not a page to prefetch. */}
                  <a
                    href={`/api/notifications/${n.id}/open`}
                    className={cn(
                      "focus-visible:after:outline-ring after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2",
                      n.unread && "font-semibold",
                    )}
                  >
                    {n.unread && <span className="sr-only">New: </span>}
                    {n.text}
                  </a>
                  <p className="text-muted-ink text-[14px]">{formatDateTime(n.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <CursorPagination
          newestHref={newestHref}
          olderHref={olderHref}
          label="Notification pages"
        />
      </section>
    </div>
  );
}
