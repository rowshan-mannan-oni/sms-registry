import type { Metadata } from "next";
import { requireStudent } from "@/features/auth/guards";
import { NotificationList } from "@/features/notifications/components/notification-list";
import { listNotifications, listReminders } from "@/features/notifications/queries";
import { cursorParam } from "@/lib/paging";

export const metadata: Metadata = { title: "Notifications" };

/** A student's reminders (due soon) and notifications (new work, deadlines, marks, replies). */
export default async function StudentNotificationsPage({
  searchParams,
}: PageProps<"/student/notifications">) {
  const session = await requireStudent();
  const before = cursorParam.parse((await searchParams).before);
  const [reminders, { notifications, older }] = await Promise.all([
    listReminders(session),
    listNotifications(session, before),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Notifications</h1>
      <NotificationList
        reminders={reminders}
        notifications={notifications}
        newestHref={before && "/student/notifications"}
        olderHref={older ? `/student/notifications?before=${older}` : undefined}
      />
    </div>
  );
}
