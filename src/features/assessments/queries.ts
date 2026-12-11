// Read-only queries for assessments and submissions.
//
// shortcut: assessments have no session field, so "who should submit" is the programme's
// students who enrolled before the deadline. Add Assessment.academicYear if one
// programme runs the same assessment in several sessions.

import { db } from "@/lib/db";

const assessmentSummary = {
  id: true,
  title: true,
  deadline: true,
  status: true,
  module: {
    select: { code: true, title: true, programmeId: true, programme: { select: { code: true } } },
  },
} as const;

/** Staff list: open first (nearest deadline first), then closed (most recent first), with counts. */
export async function listAssessments() {
  const [assessments, submissions] = await Promise.all([
    db.assessment.findMany({ select: assessmentSummary }),
    db.submission.groupBy({ by: ["assessmentId", "isLate"], _count: { _all: true } }),
  ]);
  const counts = (id: string, isLate: boolean) =>
    submissions.find((s) => s.assessmentId === id && s.isLate === isLate)?._count._all ?? 0;

  return assessments
    .map((a) => ({ ...a, onTime: counts(a.id, false), late: counts(a.id, true) }))
    .toSorted((a, b) =>
      a.status !== b.status
        ? a.status === "OPEN"
          ? -1
          : 1
        : (a.deadline.getTime() - b.deadline.getTime()) * (a.status === "OPEN" ? 1 : -1),
    );
}

export type AssessmentListItem = Awaited<ReturnType<typeof listAssessments>>[number];

/** One assessment for staff: every submission, and enrolled students who haven't submitted. */
export async function getAssessmentDetail(assessmentId: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: {
      ...assessmentSummary,
      submissions: {
        orderBy: { submittedAt: "asc" },
        select: {
          id: true,
          fileName: true,
          sizeBytes: true,
          submittedAt: true,
          isLate: true,
          attemptCount: true,
          student: { select: { id: true, studentNumber: true, fullName: true, status: true } },
        },
      },
    },
  });
  if (!assessment) return null;

  const missing = await db.student.findMany({
    where: {
      programmeId: assessment.module.programmeId,
      status: "ENROLLED",
      createdAt: { lt: assessment.deadline },
      submissions: { none: { assessmentId } },
    },
    orderBy: { fullName: "asc" },
    select: { id: true, studentNumber: true, fullName: true },
  });
  return { ...assessment, missing };
}

export type AssessmentDetail = NonNullable<Awaited<ReturnType<typeof getAssessmentDetail>>>;

/** A student's assessments (their programme's, from after they enrolled), with their submission. */
export async function listStudentAssessments(studentId: string) {
  const student = await db.student.findUniqueOrThrow({
    where: { id: studentId },
    select: { status: true, programmeId: true, createdAt: true },
  });
  const assessments = await db.assessment.findMany({
    where: { module: { programmeId: student.programmeId }, deadline: { gt: student.createdAt } },
    orderBy: { deadline: "asc" },
    select: {
      ...assessmentSummary,
      submissions: {
        where: { studentId },
        select: { id: true, fileName: true, submittedAt: true, isLate: true, attemptCount: true },
      },
    },
  });
  return {
    student,
    assessments: assessments.map(({ submissions, ...a }) => ({
      ...a,
      submission: submissions[0] ?? null,
    })),
  };
}

export type StudentAssessment = Awaited<
  ReturnType<typeof listStudentAssessments>
>["assessments"][number];

/** For downloads. Ownership is checked by the caller. */
export function getSubmissionFile(submissionId: string) {
  return db.submission.findUnique({
    where: { id: submissionId },
    select: { studentId: true, fileName: true, mimeType: true, storageKey: true },
  });
}

/** Modules for the new-assessment form. */
export function listModules() {
  return db.module.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, programme: { select: { code: true } } },
  });
}
