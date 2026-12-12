// Reading notifications: the stored ones, and reminders worked out on view.

import { listStudentAssessments } from "@/features/assessments/queries";
import { listAwaitingMarking } from "@/features/results/queries";
import type { Role } from "@/generated/prisma/enums";
import { PAGE_SIZE } from "@/lib/config";
import { db } from "@/lib/db";
import { splitPage } from "@/lib/paging";
import { dueSoon, notificationHref, notificationText } from "./rules";

/** Who is looking: academics and students get notifications; the Registry has none. */
export type Viewer = { role: Role; userId: string; studentId: string | null };

/**
 * One page of a user's notifications, newest first, with their wording and link. `before`
 * is the last one already seen (cursor paging: the list only grows); one that isn't
 * theirs means the newest page. `older` starts the next page, or is null at the end.
 */
export async function listNotifications(viewer: Viewer, before?: string) {
  const { userId } = viewer;
  const known =
    before !== undefined && (await db.notification.count({ where: { id: before, userId } })) > 0;
  const rows = await db.notification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(known && { cursor: { id: before }, skip: 1 }),
    select: {
      id: true,
      kind: true,
      createdAt: true,
      readAt: true,
      assessment: { select: { id: true, title: true } },
      actor: { select: { name: true, student: { select: { fullName: true } } } },
    },
  });
  const { items, next } = splitPage(rows);
  const staff = viewer.role !== "STUDENT";
  return {
    notifications: items.map((n) => ({
      id: n.id,
      createdAt: n.createdAt,
      unread: n.readAt === null,
      text: notificationText(
        n.kind,
        n.assessment.title,
        n.actor ? (n.actor.name ?? n.actor.student!.fullName) : null,
      ),
      href: notificationHref(n.kind, staff, n.assessment.id),
    })),
    older: next,
  };
}

export type NotificationView = Awaited<
  ReturnType<typeof listNotifications>
>["notifications"][number];

/**
 * Reminders, worked out now rather than stored, so they go away by themselves: a student's
 * assessments due within 48 hours and not handed in; an academic's assessments past their
 * deadline with work still to mark.
 */
export async function listReminders(viewer: Viewer, now: Date = new Date()) {
  if (viewer.studentId) {
    const { student, assessments } = await listStudentAssessments(viewer.studentId);
    if (student.status !== "ENROLLED") return [];
    return dueSoon(assessments, now).map((a) => ({
      id: a.id,
      kind: "due" as const,
      title: a.title,
      deadline: a.deadline,
      href: `/student/assessments/${a.id}`,
    }));
  }
  if (viewer.role !== "ACADEMIC") return [];
  const awaiting = await listAwaitingMarking(viewer, now);
  return awaiting.map((a) => ({
    id: a.id,
    kind: "mark" as const,
    title: a.title,
    unmarked: a.unmarked,
    href: `/staff/assessments/${a.id}?tab=marks`,
  }));
}

export type Reminder = Awaited<ReturnType<typeof listReminders>>[number];

/** The number on the bell: unread notifications plus current reminders. */
export async function countForBell(viewer: Viewer) {
  if (viewer.role === "REGISTRY") return 0;
  const [unread, reminders] = await Promise.all([
    db.notification.count({ where: { userId: viewer.userId, readAt: null } }),
    listReminders(viewer),
  ]);
  return unread + reminders.length;
}
