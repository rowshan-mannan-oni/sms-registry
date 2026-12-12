// What a notification says and where it leads, worked out when it's shown.

import type { NotificationKind } from "@/generated/prisma/enums";

/** Students are reminded this long before a deadline they haven't handed in for. */
export const REMINDER_HOURS = 48;

/** One line for a notification, from its kind, the assessment's title and who caused it. */
export function notificationText(kind: NotificationKind, title: string, actor: string | null) {
  switch (kind) {
    case "ASSESSMENT_PUBLISHED":
      return `New assessment: ${title}`;
    case "DEADLINE_MOVED":
      return `The deadline for ${title} has moved later`;
    case "EXTENSION_GRANTED":
      return `You have an extension for ${title}`;
    case "MARKS_PUBLISHED":
      return `Your mark for ${title} is published`;
    case "COMMENT_QUESTION":
      return `${actor} posted a question on ${title}`;
    case "COMMENT_REPLY":
      return `${actor} replied on ${title}`;
    case "MARKS_SIGNED_OFF":
      return `Marks for ${title} are signed off, ready to publish`;
  }
}

const COMMENTS: readonly NotificationKind[] = ["COMMENT_QUESTION", "COMMENT_REPLY"];

/** The page a notification opens: the assessment, at its thread or marks where that's the point. */
export function notificationHref(kind: NotificationKind, staff: boolean, assessmentId: string) {
  const base = `${staff ? "/staff" : "/student"}/assessments/${assessmentId}`;
  if (COMMENTS.includes(kind)) return `${base}#comments-heading`;
  if (kind === "MARKS_SIGNED_OFF") return `${base}?tab=marks`;
  return base;
}

/**
 * A student's reminders: open assessments not handed in whose (own) deadline is within
 * `REMINDER_HOURS`, soonest first. Worked out whenever they look, so handing in clears it.
 */
export function dueSoon<T extends { status: string; deadline: Date; submission: unknown | null }>(
  assessments: T[],
  now: Date,
): T[] {
  const until = now.getTime() + REMINDER_HOURS * 60 * 60 * 1000;
  return assessments
    .filter(
      (a) =>
        a.status === "OPEN" && !a.submission && a.deadline > now && a.deadline.getTime() <= until,
    )
    .toSorted((a, b) => a.deadline.getTime() - b.deadline.getTime());
}
