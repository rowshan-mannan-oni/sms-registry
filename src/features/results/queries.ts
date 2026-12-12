// Read-only queries for marks and results.

import { getStudentAccount } from "@/features/fees/queries";
import { PAGE_SIZE } from "@/lib/config";
import { db } from "@/lib/db";
import { splitPage } from "@/lib/paging";
import { tutorScope, type StaffViewer } from "@/features/assessments/access";
import { degreeResult, feeHoldApplies, moduleResult } from "./rules";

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
        select: { score: true, status: true, updatedAt: true, signedOffAt: true },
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

const markEvent = {
  id: true,
  action: true,
  fromScore: true,
  toScore: true,
  withheldReason: true,
  withheldNote: true,
  boardDate: true,
  at: true,
  actor: { select: { name: true } },
} as const;

/**
 * One page of an assessment's mark history for staff, newest first: every entry, change,
 * clear, sign-off, publish, withhold and lift, with who and when. `before` is the last
 * event of the previous page (cursor paging, as the log only grows); `older` starts the
 * next one, or is null at the start of the history. A cursor from another assessment or
 * an unknown one means the newest page.
 */
export async function getAssessmentMarkHistory(assessmentId: string, before?: string) {
  const known =
    before !== undefined && (await db.markEvent.count({ where: { id: before, assessmentId } })) > 0;
  const rows = await db.markEvent.findMany({
    where: { assessmentId },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(known && { cursor: { id: before }, skip: 1 }),
    select: { ...markEvent, student: { select: { fullName: true, studentNumber: true } } },
  });
  const { items, next } = splitPage(rows);
  return { events: items, older: next };
}

export type AssessmentMarkEvent = Awaited<
  ReturnType<typeof getAssessmentMarkHistory>
>["events"][number];

/**
 * Every mark a student has, for the Registry: who entered it, who released it, and its
 * history (newest first). A cleared draft has no mark, so its history is only on the
 * assessment's.
 */
export async function getStudentMarks(studentId: string) {
  const [marks, events] = await Promise.all([
    findStudentMarks(studentId),
    db.markEvent.findMany({
      where: { studentId },
      orderBy: { at: "desc" },
      select: { ...markEvent, assessmentId: true },
    }),
  ]);
  return marks.map((m) => ({
    ...m,
    history: events.filter((e) => e.assessmentId === m.assessment.id),
  }));
}

function findStudentMarks(studentId: string) {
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
      signedOffAt: true,
      boardDate: true,
      enteredBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      signedOffBy: { select: { name: true } },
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
export async function getMyResults(studentId: string, moduleId?: string) {
  // One module's marks only, if given; the summary always covers the whole programme.
  const inModule = moduleId ? { assessment: { moduleId } } : {};
  const [student, account, published, withheld] = await Promise.all([
    db.student.findUnique({ where: { id: studentId }, select: { feeHoldWaivedAt: true } }),
    getStudentAccount(studentId, { includeVoided: false }),
    db.mark.findMany({
      where: { studentId, status: "PUBLISHED", ...inModule },
      orderBy: [{ assessment: { deadline: "asc" } }],
      select: {
        id: true,
        score: true,
        publishedAt: true,
        assessment: {
          select: { id: true, title: true, module: { select: { code: true, title: true } } },
        },
      },
    }),
    db.mark.count({ where: { studentId, status: "WITHHELD", ...inModule } }),
  ]);
  if (feeHoldApplies(account.summary.isOverdue, student?.feeHoldWaivedAt ?? null)) {
    return {
      published: [],
      withheld: withheld + published.length,
      summary: await getResultsSummary(studentId, []),
    };
  }
  return { published, withheld, summary: await getResultsSummary(studentId, published) };
}

/**
 * Module results and the degree result for the student's programme, from the given marks
 * only: pass just the marks the reader may count (published, visible). Every module of the
 * programme counts towards the degree; draft assessments count towards a module's weights.
 */
export async function getResultsSummary(
  studentId: string,
  marks: { score: number; assessment: { id: string } }[],
) {
  const scores = new Map(marks.map((m) => [m.assessment.id, m.score]));
  const modules = await db.module.findMany({
    where: { programme: { students: { some: { id: studentId } } } },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      title: true,
      credits: true,
      assessments: { select: { id: true, weight: true } },
    },
  });
  const results = modules.map(({ assessments, ...m }) => ({
    ...m,
    result: moduleResult(
      assessments.map((a) => ({ weight: a.weight, score: scores.get(a.id) ?? null })),
    ),
  }));
  return { modules: results, degree: degreeResult(results) };
}

export type ResultsSummary = Awaited<ReturnType<typeof getResultsSummary>>;

/** Students with withheld results and the reasons, for the Registry. */
export function listWithheldStudents() {
  return db.student.findMany({
    where: { marks: { some: { status: "WITHHELD" } } },
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      marks: { where: { status: "WITHHELD" }, select: { withheldReason: true } },
    },
  });
}

/**
 * Assessments with saved marks that aren't published yet, oldest deadline first, with how
 * many await exam-board sign-off and how many are signed off, ready to publish.
 */
export async function listUnpublishedMarks(staff: StaffViewer, moduleId?: string) {
  const assessments = await db.assessment.findMany({
    where: {
      marks: { some: { status: "DRAFT" } },
      ...tutorScope(staff),
      ...(moduleId && { moduleId }),
    },
    orderBy: { deadline: "asc" },
    select: {
      id: true,
      title: true,
      module: { select: { code: true } },
      marks: { where: { status: "DRAFT" }, select: { signedOffAt: true } },
    },
  });
  return assessments.map(({ marks, ...a }) => {
    const ready = marks.filter((m) => m.signedOffAt).length;
    return { ...a, ready, awaitingSignOff: marks.length - ready };
  });
}

/**
 * Past-deadline assessments with work handed in but no mark yet, oldest deadline first.
 * A submission is "unmarked" when that student has no mark for the assessment.
 */
export async function listAwaitingMarking(
  staff: StaffViewer,
  now: Date = new Date(),
  moduleId?: string,
) {
  const assessments = await db.assessment.findMany({
    where: {
      status: { not: "DRAFT" },
      deadline: { lt: now },
      submissions: { some: {} },
      ...tutorScope(staff),
      ...(moduleId && { moduleId }),
    },
    orderBy: { deadline: "asc" },
    select: {
      id: true,
      title: true,
      deadline: true,
      module: { select: { code: true } },
      submissions: { select: { studentId: true } },
      marks: { select: { studentId: true } },
    },
  });
  return assessments
    .map(({ submissions, marks, ...a }) => {
      const marked = new Set(marks.map((m) => m.studentId));
      return { ...a, unmarked: submissions.filter((s) => !marked.has(s.studentId)).length };
    })
    .filter((a) => a.unmarked > 0);
}

/**
 * A module's students and their marks, for staff: the programme's enrolled students, plus
 * anyone with a mark in the module, so no mark is hidden. Every saved mark counts towards
 * the working module mark, published or not. Bounded by one cohort, so not paged.
 */
export async function getModuleMarks(moduleId: string) {
  const found = await db.module.findUnique({
    where: { id: moduleId },
    select: {
      programmeId: true,
      assessments: {
        orderBy: [{ deadline: "asc" }, { id: "asc" }],
        select: { id: true, title: true, weight: true, status: true },
      },
    },
  });
  if (!found) return null;
  const ids = found.assessments.map((a) => a.id);
  const students = await db.student.findMany({
    where: {
      programmeId: found.programmeId,
      OR: [{ status: "ENROLLED" }, { marks: { some: { assessmentId: { in: ids } } } }],
    },
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      fullName: true,
      studentNumber: true,
      status: true,
      marks: {
        where: { assessmentId: { in: ids } },
        select: { assessmentId: true, score: true, status: true },
      },
    },
  });
  return {
    assessments: found.assessments,
    students: students.map(({ marks, ...s }) => {
      const byAssessment = new Map(marks.map((m) => [m.assessmentId, m]));
      return {
        ...s,
        marks: found.assessments.map((a) => byAssessment.get(a.id) ?? null),
        result: moduleResult(
          found.assessments.map((a) => ({
            weight: a.weight,
            score: byAssessment.get(a.id)?.score ?? null,
          })),
        ),
      };
    }),
  };
}

export type ModuleMarks = NonNullable<Awaited<ReturnType<typeof getModuleMarks>>>;
