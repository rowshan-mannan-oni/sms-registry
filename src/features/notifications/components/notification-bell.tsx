"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Fired after something changes the count without a page change (Mark all as read, the stream). */
export const NOTIFICATIONS_CHANGED = "notifications-changed";
/** Fired when the live stream says a notification arrived or was read (the list listens). */
export const NOTIFICATIONS_LIVE = "notifications-live";

// One stream per tab, however many bells are mounted (the staff layout has two: sidebar and
// phone header). EventSource reconnects by itself; on (re)connecting the bells catch up.
let live: { events: EventSource; bells: number } | null = null;

function openLiveStream() {
  if (!live) {
    const events = new EventSource("/api/notifications/stream");
    const changed = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    events.addEventListener("open", changed);
    events.addEventListener("changed", () => {
      changed();
      window.dispatchEvent(new Event(NOTIFICATIONS_LIVE));
    });
    live = { events, bells: 0 };
  }
  live.bells++;
  return () => {
    if (live && --live.bells === 0) {
      live.events.close();
      live = null;
    }
  };
}

/**
 * The bell, with the number of unread notifications plus reminders. It asks the server again
 * on every page change (layouts don't re-render), when told the count changed, and the moment
 * the live stream says a notification arrived or was read. The minute timer is for reminders,
 * which change with the clock rather than with an event.
 */
export function NotificationBell({ href, initial }: { href: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const pathname = usePathname();

  useEffect(openLiveStream, []);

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
