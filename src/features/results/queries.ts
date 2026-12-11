// Read-only queries for marks and results.

import { getStudentAccount } from "@/features/fees/queries";
import { db } from "@/lib/db";
import { feeHoldApplies } from "./rules";

/**
 * One assessment's marksheet: everyone expected to submit (enrolled on the programme
 * before the deadline), plus anyone who submitted or already has a mark, so no mark is
 * ever hidden from the grid. Each row has the student's submission and mark.
 */
export async function getMarksheet(assessmentId: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { deadline: true, status: true, module: { select: { programmeId: true } } },
  });
  if (!assessment) return null;

  const students = await db.student.findMany({
    where: {
      programmeId: assessment.module.programmeId,
      OR: [
        { status: "ENROLLED", createdAt: { lt: assessment.deadline } },
        { submissions: { some: { assessmentId } } },
        { marks: { some: { assessmentId } } },
      ],
    },
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      fullName: true,
      studentNumber: true,
      status: true,
      submissions: {
        where: { assessmentId },
        select: { id: true, isLate: true },
      },
      marks: {
        where: { assessmentId },
        select: { score: true, status: true, updatedAt: true },
      },
    },
  });
  return students.map(({ submissions, marks, ...s }) => ({
    ...s,
    submission: submissions[0] ?? null,
    mark: marks[0] ?? null,
  }));
}

export type MarksheetRow = NonNullable<Awaited<ReturnType<typeof getMarksheet>>>[number];

/** Every mark a student has, for the Registry: who entered it and who released it. */
export function getStudentMarks(studentId: string) {
  return db.mark.findMany({
    where: { studentId },
    orderBy: [{ assessment: { deadline: "asc" } }],
    select: {
      id: true,
      score: true,
      status: true,
      withheldReason: true,
      withheldNote: true,
      publishedAt: true,
      updatedAt: true,
      enteredBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      assessment: {
        select: { id: true, title: true, module: { select: { code: true, title: true } } },
      },
    },
  });
}

export type StudentMark = Awaited<ReturnType<typeof getStudentMarks>>[number];

/**
 * What a student may see: published marks, unless their fees are overdue and the Registry
 * hasn't waived that. Anything they can't see is only counted, so the page can say
 * "contact the Registry" without the reason; drafts aren't mentioned.
 */
export async function getMyResults(studentId: string) {
  const [student, account, published, withheld] = await Promise.all([
    db.student.findUnique({ where: { id: studentId }, select: { feeHoldWaivedAt: true } }),
    getStudentAccount(studentId, { includeVoided: false }),
    db.mark.findMany({
      where: { studentId, status: "PUBLISHED" },
      orderBy: [{ assessment: { deadline: "asc" } }],
      select: {
        id: true,
        score: true,
        publishedAt: true,
        assessment: {
          select: { title: true, module: { select: { code: true, title: true } } },
        },
      },
    }),
    db.mark.count({ where: { studentId, status: "WITHHELD" } }),
  ]);
  if (feeHoldApplies(account.summary.isOverdue, student?.feeHoldWaivedAt ?? null)) {
    return { published: [], withheld: withheld + published.length };
  }
  return { published, withheld };
}
