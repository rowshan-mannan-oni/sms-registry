"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Fired after something changes the count without a page change (Mark all as read). */
export const NOTIFICATIONS_CHANGED = "notifications-changed";

/**
 * The bell, with the number of unread notifications plus reminders. Layouts don't re-render
 * when moving between pages, so it asks the server again on every page change, every minute
 * while the tab is visible, and when told the count changed.
 * shortcut: polling, not push; add server-sent events if a minute's delay matters.
 */
export function NotificationBell({ href, initial }: { href: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/notifications/count", { cache: "no-store" });
        if (!response.ok) return;
        const { data } = (await response.json()) as { data: { count: number } };
        if (!cancelled) setCount(data.count);
      } catch {
        // Offline: keep the last number.
      }
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [pathname]);

  const active = pathname === href;
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `Notifications, ${count} new` : "Notifications"}
      aria-current={active ? "page" : undefined}
      className={cn(
        "hover:bg-hover relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg",
        "focus-visible:outline-ring focus-visible:outline-2",
        active && "bg-manila hover:bg-manila",
      )}
    >
      <Bell aria-hidden className="size-5" />
      {count > 0 && (
        <span
          aria-hidden
          className="bg-red-ink text-background absolute top-1 right-1 min-w-5 rounded-full px-1 text-center text-[11px] leading-5 font-semibold tabular-nums"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
