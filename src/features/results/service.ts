// Use cases for marks: academics save and publish a marksheet; the Registry withholds a
// student's results, or shows them despite overdue fees.

import { db } from "@/lib/db";
import { ConflictError, NotFoundError, RuleError, ValidationError } from "@/lib/errors";
import { planMarkChange, WITHHOLD_FROM, type MarkChange } from "./rules";
import type { MarksheetInput, ReleaseInput } from "./schemas";

const MARK_CHANGED =
  "A mark has changed since you opened this page. Reload to see the latest marks.";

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
 * row is refused. Returns how many published marks went back to draft, so the academic
 * knows to publish them again.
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
    backToDraft: changes.filter((c) => c.change.kind === "update" && c.change.wasPublished).length,
  };
}

/**
 * Publishes an assessment's unreleased marks. Students with overdue fees still don't see
 * them (`feeHoldApplies`); withheld marks stay withheld. The academic publishes what they
 * saw: if a mark changed after `seenAt`, nothing is published and they're asked to reload.
 */
export async function publishMarks(assessmentId: string, seenAt: Date, decidedById: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true },
  });
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  if (assessment.status === "DRAFT") {
    throw new RuleError("Publish the assessment before entering marks.");
  }
  const now = new Date();

  return db.$transaction(async (tx) => {
    const eligible = await tx.mark.count({ where: { assessmentId, status: "DRAFT" } });
    if (eligible === 0) throw new RuleError("There are no unreleased marks to publish.");
    const { count } = await tx.mark.updateMany({
      where: { assessmentId, status: "DRAFT", updatedAt: { lte: seenAt } },
      data: { status: "PUBLISHED", publishedAt: now, decidedById },
    });
    // Throwing inside the transaction undoes the partial publish.
    if (count !== eligible) throw new ConflictError(MARK_CHANGED);
    return { published: count };
  });
}

/**
 * The Registry withholds all of a student's unwithheld marks, published or not, or lifts
 * the withhold: a mark the academic had published is published again, the rest go back to
 * unreleased. Refused (409) if any of those marks changed after `seenAt`.
 */
export async function releaseResults(studentId: string, input: ReleaseInput, decidedById: string) {
  const student = await db.student.count({ where: { id: studentId } });
  if (!student) throw new NotFoundError("This student doesn't exist.");
  const from = input.decision === "LIFT" ? (["WITHHELD"] as const) : WITHHOLD_FROM;
  const where = { studentId, status: { in: [...from] }, updatedAt: { lte: input.seenAt } };

  return db.$transaction(async (tx) => {
    const eligible = await tx.mark.count({ where: { studentId, status: { in: [...from] } } });
    if (eligible === 0) {
      throw new RuleError(
        input.decision === "LIFT"
          ? "There are no withheld results."
          : "There are no results to withhold.",
      );
    }
    let count: number;
    if (input.decision === "WITHHELD") {
      // publishedAt is kept, so lifting knows whether the academic had published it.
      ({ count } = await tx.mark.updateMany({
        where,
        data: {
          status: "WITHHELD",
          withheldReason: input.reason,
          withheldNote: input.note ?? null,
          decidedById,
        },
      }));
    } else {
      const lifted = { withheldReason: null, withheldNote: null };
      const published = await tx.mark.updateMany({
        where: { ...where, publishedAt: { not: null } },
        data: { ...lifted, status: "PUBLISHED", decidedById },
      });
      const unreleased = await tx.mark.updateMany({
        where: { ...where, publishedAt: null },
        data: { ...lifted, status: "DRAFT", decidedById: null },
      });
      count = published.count + unreleased.count;
    }
    if (count !== eligible) throw new ConflictError(MARK_CHANGED);
    return { decision: input.decision, count };
  });
}

/**
 * Shows a student's published results despite overdue fees (`waived`), or hides them
 * again. Only changes from the state the officer saw, so a double click gets a 409.
 */
export async function setFeeHoldWaiver(studentId: string, waived: boolean, staffUserId: string) {
  const { count } = await db.student.updateMany({
    where: { id: studentId, feeHoldWaivedAt: waived ? null : { not: null } },
    data: waived
      ? { feeHoldWaivedAt: new Date(), feeHoldWaivedById: staffUserId }
      : { feeHoldWaivedAt: null, feeHoldWaivedById: null },
  });
  if (count === 0) {
    const exists = await db.student.count({ where: { id: studentId } });
    if (!exists) throw new NotFoundError("This student doesn't exist.");
    throw new ConflictError(
      waived
        ? "Results are already shown despite overdue fees."
        : "Results are already hidden while fees are overdue.",
    );
  }
  return { waived };
}
