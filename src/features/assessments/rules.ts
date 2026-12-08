import type { AssessmentStatus, EnrolmentStatus } from "@/generated/prisma/enums";

export type SubmissionAttempt = {
  now: Date;
  studentStatus: EnrolmentStatus;
  studentProgrammeId: string;
  assessment: { programmeId: string; status: AssessmentStatus; deadline: Date };
  /** The student's current submission for this assessment, if any. */
  existing: { submittedAt: Date } | null;
};

export type SubmissionDecision =
  { allowed: true; isLate: boolean; isResubmission: boolean } | { allowed: false; reason: string };

/** Late = strictly after the deadline. Uses server time, never the browser's clock. */
export function isLate(submittedAt: Date, deadline: Date): boolean {
  return submittedAt.getTime() > deadline.getTime();
}

/**
 * Decides whether a student may upload work for an assessment right now.
 *
 * - Only ENROLLED students on the assessment's programme can submit.
 * - CLOSED assessments accept nothing. The deadline itself doesn't close an
 *   assessment: late work is accepted (and flagged) until staff close it.
 * - Before the deadline a student may resubmit as often as they like.
 * - After the deadline only a first submission is accepted (flagged late).
 *   A resubmission is refused, so late work can never replace on-time work
 *   and a late submission can't be swapped for an even later one.
 */
export function decideSubmission(attempt: SubmissionAttempt): SubmissionDecision {
  const { now, studentStatus, studentProgrammeId, assessment, existing } = attempt;

  if (studentStatus !== "ENROLLED") {
    return {
      allowed: false,
      reason: `Only enrolled students can submit work (current status: ${studentStatus.toLowerCase()}).`,
    };
  }
  if (studentProgrammeId !== assessment.programmeId) {
    return { allowed: false, reason: "This assessment is not part of your programme." };
  }
  if (assessment.status === "CLOSED") {
    return { allowed: false, reason: "This assessment is closed to submissions." };
  }

  const late = isLate(now, assessment.deadline);

  if (existing && late) {
    return {
      allowed: false,
      reason: "The deadline has passed, so your existing submission can no longer be replaced.",
    };
  }

  return { allowed: true, isLate: late, isResubmission: existing !== null };
}
