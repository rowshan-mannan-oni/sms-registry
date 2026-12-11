// Use cases for marks: academics save a marksheet, the Registry publishes or withholds
// a student's results.

import { db } from "@/lib/db";
import { ConflictError, NotFoundError, RuleError, ValidationError } from "@/lib/errors";
import { planMarkChange, RELEASE_FROM, type MarkChange } from "./rules";
import type { MarksheetInput, ReleaseInput } from "./schemas";

/** A changed score is a new result: it loses any earlier release decision. */
const BACK_TO_DRAFT = {
  status: "DRAFT",
  publishedAt: null,
  withheldReason: null,
  withheldNote: null,
  decidedById: null,
} as const;

/**
 * Saves every changed cell of one assessment's marksheet, all or nothing. Errors are
 * reported per student (the field is the student id), and nothing is written if any
 * row is refused. Returns how many released marks went back to draft, so the academic
 * knows the Registry must release them again.
 * shortcut: two academics saving the same cell at once means the last save wins.
 */
export async function saveMarks(assessmentId: string, input: MarksheetInput, enteredById: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true, module: { select: { programmeId: true } } },
  });
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  if (assessment.status === "DRAFT") {
    throw new RuleError("Publish the assessment before entering marks.");
  }

  const studentIds = input.marks.map((m) => m.studentId);
  const [students, existing] = await Promise.all([
    db.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, programmeId: true },
    }),
    db.mark.findMany({
      where: { assessmentId, studentId: { in: studentIds } },
      select: { studentId: true, score: true, status: true },
    }),
  ]);
  const programmeOf = new Map(students.map((s) => [s.id, s.programmeId]));
  const markOf = new Map(existing.map((m) => [m.studentId, m]));

  const errors: Record<string, string[]> = {};
  const changes: { studentId: string; change: Exclude<MarkChange, { kind: "none" | "refuse" }> }[] =
    [];
  for (const { studentId, score } of input.marks) {
    if (programmeOf.get(studentId) !== assessment.module.programmeId) {
      errors[studentId] = ["This student isn't on the assessment's programme."];
      continue;
    }
    const change = planMarkChange(markOf.get(studentId) ?? null, score);
    if (change.kind === "refuse") errors[studentId] = [change.reason];
    else if (change.kind !== "none") changes.push({ studentId, change });
  }
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);

  await db.$transaction(
    changes.map(({ studentId, change }) => {
      const where = { studentId_assessmentId: { studentId, assessmentId } };
      switch (change.kind) {
        case "create":
          return db.mark.create({
            data: { studentId, assessmentId, score: change.score, enteredById },
          });
        case "update":
          return db.mark.update({
            where,
            data: { score: change.score, enteredById, ...BACK_TO_DRAFT },
          });
        case "delete":
          return db.mark.delete({ where });
      }
    }),
  );
  return {
    saved: changes.length,
    backToDraft: changes.filter((c) => c.change.kind === "update" && c.change.wasReleased).length,
  };
}

/**
 * Publishes or withholds all of one student's results that the decision applies to.
 * The officer decides on what they saw: if any of those marks changed after `seenAt`
 * (an academic re-marked it), nothing is released and they're asked to reload.
 */
export async function releaseResults(studentId: string, input: ReleaseInput, decidedById: string) {
  const student = await db.student.count({ where: { id: studentId } });
  if (!student) throw new NotFoundError("This student doesn't exist.");
  const from = RELEASE_FROM[input.decision];
  const now = new Date();

  return db.$transaction(async (tx) => {
    const eligible = await tx.mark.count({ where: { studentId, status: { in: [...from] } } });
    if (eligible === 0) {
      throw new RuleError(
        input.decision === "PUBLISHED"
          ? "There are no unreleased or withheld results to publish."
          : "There are no results to withhold.",
      );
    }
    const { count } = await tx.mark.updateMany({
      where: { studentId, status: { in: [...from] }, updatedAt: { lte: input.seenAt } },
      data:
        input.decision === "PUBLISHED"
          ? {
              status: "PUBLISHED",
              publishedAt: now,
              withheldReason: null,
              withheldNote: null,
              decidedById,
            }
          : {
              status: "WITHHELD",
              publishedAt: null,
              withheldReason: input.reason,
              withheldNote: input.note ?? null,
              decidedById,
            },
    });
    // Throwing inside the transaction undoes the partial release.
    if (count !== eligible) {
      throw new ConflictError(
        "A mark has changed since you opened this page. Reload to see the latest marks.",
      );
    }
    return { decision: input.decision, count };
  });
}
