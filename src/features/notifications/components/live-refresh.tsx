"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { NOTIFICATIONS_LIVE } from "./notification-bell";

/** On the Notifications page: shows a new notification as soon as the bell hears of it. */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener(NOTIFICATIONS_LIVE, refresh);
    return () => window.removeEventListener(NOTIFICATIONS_LIVE, refresh);
  }, [router]);
  return null;
}
