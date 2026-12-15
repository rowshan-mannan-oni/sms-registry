// Use cases for marks: academics save and publish a marksheet; the Registry withholds a
// student's results, or shows them despite overdue fees. Every change to a mark is also
// written to its history (MarkEvent), in the same transaction.

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { dateOnly, todayInLondon } from "@/lib/dates";
import { ConflictError, NotFoundError, RuleError, ValidationError } from "@/lib/errors";
import { listOverdueAccounts } from "@/features/fees/queries";
import { notify, studentUsers, tutorsOf } from "@/features/notifications/service";
import { feeHoldApplies, planMarkChange, WITHHOLD_FROM, type MarkChange } from "./rules";
import type { MarksheetInput, ReleaseInput, SignOffInput } from "./schemas";

const MARK_CHANGED =
  "A mark has changed since you opened this page. Reload to see the latest marks.";

/** A changed score is a new result: it loses any earlier sign-off and release decision. */
const BACK_TO_DRAFT = {
  status: "DRAFT",
  publishedAt: null,
  withheldReason: null,
  withheldNote: null,
  decidedById: null,
  signedOffAt: null,
  signedOffById: null,
  boardDate: null,
} as const;

/** Drafts the exam board hasn't signed off: what a sign-off covers. */
const AWAITING_SIGN_OFF = { status: "DRAFT", signedOffAt: null } as const;

type Tx = Prisma.TransactionClient;
type SeenMark = { id: string; studentId: string; assessmentId: string; publishedAt: Date | null };

/**
 * The marks in `scope`, as the user saw them: refused (409) if any changed after `seenAt`,
 * because they decided on what was on their screen.
 */
async function marksAsSeen(tx: Tx, scope: Prisma.MarkWhereInput, seenAt: Date) {
  const marks = await tx.mark.findMany({
    where: scope,
    select: { id: true, studentId: true, assessmentId: true, publishedAt: true, updatedAt: true },
  });
  if (marks.some((m) => m.updatedAt > seenAt)) throw new ConflictError(MARK_CHANGED);
  return marks;
}

/**
 * Applies `data` to exactly these marks and records `event` in each one's history. If one
 * changed since it was read, nothing is applied (409; the caller's transaction rolls back).
 */
async function decide(
  tx: Tx,
  marks: SeenMark[],
  seenAt: Date,
  data: Prisma.MarkUncheckedUpdateManyInput,
  event: Omit<Prisma.MarkEventCreateManyInput, "studentId" | "assessmentId">,
) {
  if (marks.length === 0) return;
  const { count } = await tx.mark.updateMany({
    where: { id: { in: marks.map((m) => m.id) }, updatedAt: { lte: seenAt } },
    data,
  });
  if (count !== marks.length) throw new ConflictError(MARK_CHANGED);
  await tx.markEvent.createMany({
    data: marks.map(({ studentId, assessmentId }) => ({ studentId, assessmentId, ...event })),
  });
}

async function requirePublishedAssessment(assessmentId: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true },
  });
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  if (assessment.status === "DRAFT") {
    throw new RuleError("Publish the assessment before entering marks.");
  }
}

/**
 * The Registry records that the exam board has signed off an assessment's draft marks,
 * as the officer saw them: a mark changed after `seenAt` refuses the lot (409). Withheld
 * marks aren't covered; once lifted back to draft, they need a sign-off of their own.
 */
export async function signOffMarks(
  assessmentId: string,
  input: SignOffInput,
  signedOffById: string,
) {
  await requirePublishedAssessment(assessmentId);
  const boardDate = dateOnly(input.boardDate);
  if (boardDate > todayInLondon()) {
    throw new ValidationError({ boardDate: ["The exam board can't have met in the future."] });
  }
  return db.$transaction(async (tx) => {
    const marks = await marksAsSeen(tx, { assessmentId, ...AWAITING_SIGN_OFF }, input.seenAt);
    if (marks.length === 0) throw new RuleError("There are no marks waiting for sign-off.");
    await decide(
      tx,
      marks,
      input.seenAt,
      { signedOffAt: new Date(), signedOffById, boardDate },
      { action: "SIGNED_OFF", boardDate, actorId: signedOffById },
    );
    await notify(tx, "MARKS_SIGNED_OFF", assessmentId, await tutorsOf(tx, assessmentId));
    return { signedOff: marks.length };
  });
}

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

  const events = changes.map(({ studentId, change }) => ({
    studentId,
    assessmentId,
    actorId: enteredById,
    ...(change.kind === "create"
      ? { action: "ENTERED" as const, toScore: change.score }
      : change.kind === "update"
        ? {
            action: "CHANGED" as const,
            fromScore: markOf.get(studentId)!.score,
            toScore: change.score,
          }
        : { action: "CLEARED" as const, fromScore: markOf.get(studentId)!.score }),
  }));
  await db.$transaction([
    ...changes.map(({ studentId, change }) => {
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
    db.markEvent.createMany({ data: events }),
  ]);
  return {
    saved: changes.length,
    backToDraft: changes.filter((c) => c.change.kind === "update" && c.change.wasPublished).length,
  };
}

/**
 * Publishes an assessment's signed-off draft marks; drafts awaiting sign-off stay as they
 * are. Students with overdue fees still don't see them (`feeHoldApplies`); withheld marks
 * stay withheld. The academic publishes what they saw: if a mark changed after `seenAt`
 * (including a new sign-off), nothing is published and they're asked to reload.
 */
export async function publishMarks(assessmentId: string, seenAt: Date, decidedById: string) {
  await requirePublishedAssessment(assessmentId);
  const now = new Date();

  return db.$transaction(async (tx) => {
    const [marks, awaitingSignOff] = await Promise.all([
      marksAsSeen(tx, { assessmentId, status: "DRAFT", signedOffAt: { not: null } }, seenAt),
      tx.mark.count({ where: { assessmentId, ...AWAITING_SIGN_OFF } }),
    ]);
    if (marks.length === 0) {
      throw new RuleError(
        awaitingSignOff > 0
          ? "These marks need exam board sign-off before you can publish them. The Registry records it."
          : "There are no unreleased marks to publish.",
      );
    }
    await decide(
      tx,
      marks,
      seenAt,
      { status: "PUBLISHED", publishedAt: now, decidedById },
      { action: "PUBLISHED", actorId: decidedById },
    );
    // Only students who can see it now: a fee hold hides it, and saying "published"
    // would give that away.
    // shortcut: lifting a fee hold later doesn't notify; the mark simply appears.
    const held = new Set(
      (
        await listOverdueAccounts(
          todayInLondon(),
          marks.map((m) => m.studentId),
        )
      )
        .filter((s) => feeHoldApplies(true, s.feeHoldWaivedAt))
        .map((s) => s.id),
    );
    const visible = marks.map((m) => m.studentId).filter((id) => !held.has(id));
    await notify(tx, "MARKS_PUBLISHED", assessmentId, await studentUsers(tx, visible));
    return { published: marks.length, awaitingSignOff };
  });
}

/**
 * The Registry withholds all of a student's unwithheld marks (or just `markId`), published
 * or not, or lifts the withhold: a mark the academic had published is published again, the
 * rest go back to unreleased. Refused (409) if any of those marks changed after `seenAt`.
 */
export async function releaseResults(studentId: string, input: ReleaseInput, decidedById: string) {
  const student = await db.student.count({ where: { id: studentId } });
  if (!student) throw new NotFoundError("This student doesn't exist.");
  const { markId } = input;
  if (markId && !(await db.mark.count({ where: { id: markId, studentId } }))) {
    throw new NotFoundError("This mark doesn't exist.");
  }
  const from = input.decision === "LIFT" ? (["WITHHELD"] as const) : WITHHOLD_FROM;
  const scope = { studentId, ...(markId && { id: markId }), status: { in: [...from] } };
  const { seenAt } = input;

  return db.$transaction(async (tx) => {
    const marks = await marksAsSeen(tx, scope, seenAt);
    if (marks.length === 0) {
      throw new RuleError(
        markId
          ? input.decision === "LIFT"
            ? "This mark isn't withheld. Reload the page."
            : "This mark is already withheld. Reload the page."
          : input.decision === "LIFT"
            ? "There are no withheld results."
            : "There are no results to withhold.",
      );
    }
    if (input.decision === "WITHHELD") {
      const reason = { withheldReason: input.reason, withheldNote: input.note ?? null };
      // publishedAt is kept, so lifting knows whether the academic had published it.
      await decide(
        tx,
        marks,
        seenAt,
        { status: "WITHHELD", ...reason, decidedById },
        { action: "WITHHELD", ...reason, actorId: decidedById },
      );
    } else {
      const lifted = { withheldReason: null, withheldNote: null };
      const event = { action: "LIFTED" as const, actorId: decidedById };
      await decide(
        tx,
        marks.filter((m) => m.publishedAt),
        seenAt,
        { ...lifted, status: "PUBLISHED", decidedById },
        event,
      );
      await decide(
        tx,
        marks.filter((m) => !m.publishedAt),
        seenAt,
        { ...lifted, status: "DRAFT", decidedById: null },
        event,
      );
    }
    return { decision: input.decision, count: marks.length };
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
