import type { Metadata } from "next";
import { requireStaff } from "@/features/auth/guards";
import { NotificationList } from "@/features/notifications/components/notification-list";
import { listNotifications, listReminders } from "@/features/notifications/queries";
import { cursorParam } from "@/lib/paging";

export const metadata: Metadata = { title: "Notifications" };

/** An academic's reminders (work to mark) and notifications (questions, sign-offs). */
export default async function StaffNotificationsPage({
  searchParams,
}: PageProps<"/staff/notifications">) {
  const session = await requireStaff("ACADEMIC");
  const before = cursorParam.parse((await searchParams).before);
  const [reminders, { notifications, older }] = await Promise.all([
    listReminders(session),
    listNotifications(session, before),
  ]);
  return (
    <div className="flex max-w-[760px] flex-col gap-6">
      <h1 className="text-2xl font-bold">Notifications</h1>
      <NotificationList
        reminders={reminders}
        notifications={notifications}
        newestHref={before && "/staff/notifications"}
        olderHref={older ? `/staff/notifications?before=${older}` : undefined}
      />
    </div>
  );
}
