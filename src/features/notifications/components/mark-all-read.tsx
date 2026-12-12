"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { NOTIFICATIONS_CHANGED } from "./notification-bell";

export function MarkAllRead() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markAll() {
    setPending(true);
    const result = await apiRequest("POST", "/api/notifications/read", {});
    setPending(false);
    if (!result.ok) return setError(result.error.message);
    setError(null);
    router.refresh();
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" className="bg-background" onClick={markAll} disabled={pending}>
        {pending ? "Marking…" : "Mark all as read"}
      </Button>
      {error && (
        <p role="alert" className="text-red-ink text-[14px]">
          {error}
        </p>
      )}
    </div>
  );
}
