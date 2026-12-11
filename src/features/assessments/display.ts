// How assessments and submissions are shown: labels, badge colours, "due in" wording.

import type { BadgeTone } from "@/components/shared/status-badge";
import type { AssessmentStatus } from "@/generated/prisma/enums";
import { daysBetween, todayInLondon } from "@/lib/dates";

export const ASSESSMENT_STATUS: Record<AssessmentStatus, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  OPEN: { label: "Open", tone: "positive" },
  CLOSED: { label: "Closed", tone: "neutral" },
};

export const SUBMITTED = {
  onTime: { label: "On time", tone: "positive" },
  late: { label: "Late", tone: "warning" },
} as const satisfies Record<string, { label: string; tone: BadgeTone }>;

/** "Due today", "Due in 3 days", "2 days ago", counted in UK calendar days. */
export function dueWording(deadline: Date, now: Date = new Date()): string {
  const days = daysBetween(todayInLondon(now), todayInLondon(deadline));
  if (deadline <= now)
    return days === 0 ? "Deadline passed today" : `Deadline passed ${plural(-days)} ago`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${plural(days)}`;
}

const plural = (n: number) => (n === 1 ? "1 day" : `${n} days`);

type StudentView = {
  status: AssessmentStatus;
  deadline: Date;
  submission: { isLate: boolean } | null;
};

/**
 * The one badge a student sees on each assessment. Red only for an enrolled student:
 * a deferred or withdrawn student isn't expected to submit, as on the staff "missing" list.
 */
export function studentAssessmentBadge(a: StudentView, enrolled: boolean, now: Date = new Date()) {
  if (a.submission) return a.submission.isLate ? SUBMITTED.late : SUBMITTED.onTime;
  if (!enrolled) return { label: "Not submitted", tone: "neutral" as const };
  if (a.status === "CLOSED") return { label: "Not submitted", tone: "alert" as const };
  if (a.deadline < now) return { label: "Overdue", tone: "alert" as const };
  return { label: "To do", tone: "strong" as const };
}

export type StudentGroup = "pastDeadline" | "dueThisWeek" | "later" | "handedIn";

export const STUDENT_GROUP_TITLE: Record<StudentGroup, string> = {
  pastDeadline: "Past deadline",
  dueThisWeek: "Due this week",
  later: "Later",
  handedIn: "Handed in",
};

/**
 * Sorts a student's assessments into what needs doing first: missed work, then the
 * next seven UK calendar days, then later, then what's handed in (most recent first).
 * Closed without a submission counts as past deadline: it can't be handed in any more.
 */
export function groupStudentAssessments<
  T extends { deadline: Date; status: AssessmentStatus; submission: unknown },
>(assessments: T[], now: Date = new Date()): { group: StudentGroup; items: T[] }[] {
  const today = todayInLondon(now);
  const groupOf = (a: T): StudentGroup => {
    if (a.submission) return "handedIn";
    if (a.deadline <= now || a.status === "CLOSED") return "pastDeadline";
    return daysBetween(today, todayInLondon(a.deadline)) <= 7 ? "dueThisWeek" : "later";
  };
  const byDeadline = (a: T, b: T) => a.deadline.getTime() - b.deadline.getTime();

  return (Object.keys(STUDENT_GROUP_TITLE) as StudentGroup[])
    .map((group) => {
      const items = assessments.filter((a) => groupOf(a) === group).toSorted(byDeadline);
      return { group, items: group === "handedIn" ? items.toReversed() : items };
    })
    .filter(({ items }) => items.length > 0);
}
