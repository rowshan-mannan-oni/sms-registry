// Writing notifications: created inside the transaction of the change they report (so one
// exists exactly when the change does), and marked read by the user.

import type { Prisma } from "@/generated/prisma/client";
import type { NotificationKind } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import type { Viewer } from "./queries";
import { notificationHref } from "./rules";

type Tx = Prisma.TransactionClient;

/** One notification per user (duplicates dropped), never to the person who caused it. */
export async function notify(
  tx: Tx,
  kind: NotificationKind,
  assessmentId: string,
  userIds: string[],
  actorId: string | null = null,
) {
  const recipients = [...new Set(userIds)].filter((id) => id !== actorId);
  if (recipients.length === 0) return;
  await tx.notification.createMany({
    data: recipients.map((userId) => ({ userId, kind, assessmentId, actorId })),
  });
}

const ids = (users: { id: string }[]) => users.map((u) => u.id);

/**
 * Students expected to hand in an assessment: enrolled on its programme and joined before
 * its deadline (the same rule as the student work list). Read after any deadline change.
 */
export async function expectedStudents(tx: Tx, assessmentId: string) {
  const { deadline, module } = await tx.assessment.findUniqueOrThrow({
    where: { id: assessmentId },
    select: { deadline: true, module: { select: { programmeId: true } } },
  });
  return ids(
    await tx.user.findMany({
      where: {
        student: {
          programmeId: module.programmeId,
          status: "ENROLLED",
          createdAt: { lt: deadline },
        },
      },
      select: { id: true },
    }),
  );
}

/** The module's tutors, if their account is active. */
export async function tutorsOf(tx: Tx, assessmentId: string) {
  return ids(
    await tx.user.findMany({
      where: {
        deactivatedAt: null,
        tutorOf: { some: { module: { assessments: { some: { id: assessmentId } } } } },
      },
      select: { id: true },
    }),
  );
}

/** Students who have posted under this brief, so a later post is a reply to them. */
export async function threadStudents(tx: Tx, assessmentId: string) {
  return ids(
    await tx.user.findMany({
      where: { role: "STUDENT", comments: { some: { assessmentId } } },
      select: { id: true },
    }),
  );
}

/** The login of each student record. */
export async function studentUsers(tx: Tx, studentIds: string[]) {
  return ids(
    await tx.user.findMany({ where: { studentId: { in: studentIds } }, select: { id: true } }),
  );
}

/** Marks one of the user's notifications read and returns where it leads; null if not theirs. */
export async function openNotification(viewer: Viewer, id: string) {
  const found = await db.notification.findFirst({
    where: { id, userId: viewer.userId },
    select: { kind: true, assessmentId: true, readAt: true },
  });
  if (!found) return null;
  if (found.readAt === null) {
    await db.notification.updateMany({ where: { id, readAt: null }, data: { readAt: new Date() } });
  }
  return notificationHref(found.kind, viewer.role !== "STUDENT", found.assessmentId);
}

/** Marks all of the user's notifications read; returns how many changed. */
export async function markAllRead(viewer: Viewer) {
  const { count } = await db.notification.updateMany({
    where: { userId: viewer.userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { read: count };
}
