// Use cases that change assessments and submissions.

import { randomUUID } from "node:crypto";
import type { AssessmentStatus, Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { fromLondonDateTime } from "@/lib/dates";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RuleError,
  ValidationError,
} from "@/lib/errors";
import { requireAssessmentAccess } from "./access";
import { studentAccess } from "./queries";
import {
  expectedStudents,
  notify,
  studentUsers,
  threadStudents,
  tutorsOf,
} from "@/features/notifications/service";
import { deleteFile, saveFile } from "@/lib/storage";
import {
  checkLaterDeadline,
  checkSubmissionFile,
  decideSubmission,
  studentDeadline,
  type UploadedFile,
} from "./rules";
import type {
  AssessmentInput,
  AssessmentStatusInput,
  BriefInput,
  CommentInput,
  ExtensionInput,
  MoveDeadlineInput,
} from "./schemas";

/** Most files a brief can have: enough for a brief, a marking grid and some reading. */
export const MAX_ATTACHMENTS = 10;

/** The deadline (UK time) must be in the future and the module must exist. */
async function checkModuleAndDeadline(input: { moduleId: string; deadline: string }) {
  const deadline = fromLondonDateTime(input.deadline)!; // the schema checked it
  const fields: Record<string, string[]> = {};
  if (deadline <= new Date()) fields.deadline = ["The deadline must be in the future."];
  const moduleExists = await db.module.count({ where: { id: input.moduleId } });
  if (!moduleExists) fields.moduleId = ["Choose a module from the list."];
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);
  return deadline;
}

/**
 * A module's weights can't add up to more than 100% (exactly 100% gives a module mark).
 * shortcut: two academics saving weights in one module at once could pass 100% together;
 * the module then shows as in progress until fixed. Lock the module row if that matters.
 */
async function checkWeight(moduleId: string, weight: number, assessmentId?: string) {
  const [module, others] = await Promise.all([
    db.module.findUnique({ where: { id: moduleId }, select: { code: true } }),
    db.assessment.aggregate({
      where: { moduleId, ...(assessmentId && { id: { not: assessmentId } }) },
      _sum: { weight: true },
    }),
  ]);
  const used = others._sum.weight ?? 0;
  if (module && used + weight > 100) {
    throw new ValidationError({
      weight: [
        used >= 100
          ? `${module.code}'s other assessments already count for 100%. Lower one of them first, or leave this empty.`
          : `${module.code}'s other assessments already count for ${used}%, so this one can be at most ${100 - used}%.`,
      ],
    });
  }
}

/** A new assessment starts as a draft: students see nothing until it's published. */
export async function createAssessment(input: AssessmentInput) {
  const deadline = await checkModuleAndDeadline(input);
  if (input.weight !== undefined) await checkWeight(input.moduleId, input.weight);
  return db.assessment.create({
    data: {
      title: input.title,
      moduleId: input.moduleId,
      deadline,
      weight: input.weight,
      status: "DRAFT",
    },
    select: { id: true, title: true, deadline: true },
  });
}

async function findAssessment(assessmentId: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true, moduleId: true, weight: true },
  });
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  return assessment;
}

/**
 * Saves the title and instructions, and while it's a draft the module and deadline.
 * Once students can see it, module and deadline are fixed (work may already be in), and
 * each change is stamped so students see "Updated".
 * shortcut: two academics saving the same brief at once means the last save wins; add a
 * version check if co-editing becomes common.
 */
export async function updateBrief(assessmentId: string, input: BriefInput) {
  const current = await findAssessment(assessmentId);
  const draft = current.status === "DRAFT";
  const { moduleId, deadline } = input;
  let timing = {};
  if (moduleId !== undefined || deadline !== undefined) {
    if (!draft) {
      throw new RuleError(
        "The module and deadline can't change once students can see the assessment.",
      );
    }
    if (moduleId === undefined || deadline === undefined) {
      throw new ValidationError({
        [moduleId === undefined ? "moduleId" : "deadline"]: [
          "Send the module and deadline together.",
        ],
      });
    }
    timing = { moduleId, deadline: await checkModuleAndDeadline({ moduleId, deadline }) };
  }
  const weight = input.weight ?? current.weight;
  if (weight !== null) await checkWeight(moduleId ?? current.moduleId, weight, assessmentId);
  return db.assessment.update({
    where: { id: assessmentId },
    data: {
      title: input.title,
      instructions: input.instructions,
      weight: input.weight,
      ...timing,
      ...(!draft && { briefUpdatedAt: new Date() }),
    },
    select: { id: true, title: true },
  });
}

/**
 * Makes a draft visible to students, and tells the students expected to hand it in.
 * Refused once the deadline has passed.
 */
export async function publishAssessment(assessmentId: string) {
  const now = new Date();
  return db.$transaction(async (tx) => {
    const { count } = await tx.assessment.updateMany({
      where: { id: assessmentId, status: "DRAFT", deadline: { gt: now } },
      data: { status: "OPEN", publishedAt: now },
    });
    if (count === 0) {
      const assessment = await tx.assessment.findUnique({
        where: { id: assessmentId },
        select: { status: true },
      });
      if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
      if (assessment.status !== "DRAFT") {
        throw new ConflictError("This assessment has already been published. Reload the page.");
      }
      throw new RuleError("The deadline has passed. Change the deadline before publishing.");
    }
    await notify(
      tx,
      "ASSESSMENT_PUBLISHED",
      assessmentId,
      await expectedStudents(tx, assessmentId),
    );
    return { status: "OPEN" as const, publishedAt: now };
  });
}

/** Once students can see the brief, a change to its files is shown to them as "Updated". */
function stampUpdated(assessmentId: string, status: AssessmentStatus) {
  if (status === "DRAFT") return [];
  return [
    db.assessment.update({ where: { id: assessmentId }, data: { briefUpdatedAt: new Date() } }),
  ];
}

/** Adds a file for students to the brief (PDF or Word, checked by content like submissions). */
export async function addAttachment(assessmentId: string, upload: UploadedFile) {
  const file = checkSubmissionFile(upload);
  if (!file.ok) throw new ValidationError({ file: [file.error] });
  const { status } = await findAssessment(assessmentId);
  // shortcut: two uploads at the same moment can both pass this count and make 11 files;
  // harmless, so no lock.
  const count = await db.assessmentAttachment.count({ where: { assessmentId } });
  if (count >= MAX_ATTACHMENTS) {
    throw new RuleError(`A brief can have up to ${MAX_ATTACHMENTS} files. Remove one first.`);
  }

  const storageKey = `briefs/${assessmentId}/${randomUUID()}.${file.extension}`;
  await saveFile(storageKey, upload.bytes);
  try {
    const [attachment] = await db.$transaction([
      db.assessmentAttachment.create({
        data: {
          assessmentId,
          fileName: file.displayName,
          storageKey,
          mimeType: file.mimeType,
          sizeBytes: upload.bytes.length,
        },
        select: { id: true, fileName: true, sizeBytes: true },
      }),
      ...stampUpdated(assessmentId, status),
    ]);
    return attachment;
  } catch (error) {
    await deleteFile(storageKey);
    throw error;
  }
}

/** Removes a file from the brief. Students who downloaded it keep their copy, of course. */
export async function removeAttachment(assessmentId: string, attachmentId: string) {
  const { status } = await findAssessment(assessmentId);
  const attachment = await db.assessmentAttachment.findFirst({
    where: { id: attachmentId, assessmentId },
    select: { storageKey: true },
  });
  if (!attachment) throw new NotFoundError("This file has already been removed.");
  await db.$transaction([
    db.assessmentAttachment.delete({ where: { id: attachmentId } }),
    ...stampUpdated(assessmentId, status),
  ]);
  // The row is gone, so nobody can reach the file; a failure here only leaves it unused.
  await deleteFile(attachment.storageKey).catch((error) =>
    console.error("Couldn't delete a removed brief file:", error),
  );
  return { removed: true };
}

/**
 * Closes an assessment to submissions, or reopens it. Like status changes on a
 * student, it only applies if the status is still the one staff were looking at.
 */
export async function setAssessmentStatus(assessmentId: string, input: AssessmentStatusInput) {
  if (input.to === input.expectedFrom)
    throw new RuleError("The assessment already has this status.");
  const { count } = await db.assessment.updateMany({
    where: { id: assessmentId, status: input.expectedFrom },
    data: { status: input.to },
  });
  if (count === 0) {
    const exists = await db.assessment.count({ where: { id: assessmentId } });
    if (!exists) throw new NotFoundError("This assessment doesn't exist.");
    throw new ConflictError("Someone else has just changed this assessment. Reload the page.");
  }
  return { status: input.to };
}

const DRAFT_DEADLINE = "While it's a draft, change the deadline in the brief editor.";
const DEADLINE_RACE = "Someone else has just changed this deadline. Reload the page.";

/**
 * Moves a published assessment's deadline, only ever later and into the future (even
 * once it has passed). Work already handed in keeps its late flag: it was fixed on arrival.
 */
export async function moveDeadline(
  assessmentId: string,
  input: MoveDeadlineInput,
  movedById: string,
) {
  const now = new Date();
  const next = fromLondonDateTime(input.deadline)!; // the schema checked it
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { status: true, deadline: true },
  });
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  if (assessment.status === "DRAFT") throw new RuleError(DRAFT_DEADLINE);
  const problem = checkLaterDeadline(next, assessment.deadline, now);
  if (problem) throw new ValidationError({ deadline: [problem] });

  return db.$transaction(async (tx) => {
    // Only from the deadline this decision was about, so two moves at once can't both apply.
    const { count } = await tx.assessment.updateMany({
      where: { id: assessmentId, deadline: assessment.deadline },
      data: { deadline: next, deadlineMovedAt: now, deadlineMovedById: movedById },
    });
    if (count === 0) throw new ConflictError(DEADLINE_RACE);
    await notify(tx, "DEADLINE_MOVED", assessmentId, await expectedStudents(tx, assessmentId));
    return { deadline: next };
  });
}

/**
 * Gives one student a later deadline. They must be able to hand in: enrolled on the
 * programme, and joined before the deadline (otherwise they can't see the assessment).
 * Granting again moves their extension, only ever later.
 * shortcut: a new grant replaces the old date, reason and who granted it; keep a history
 * table if earlier grants need auditing.
 */
export async function grantExtension(
  assessmentId: string,
  input: ExtensionInput,
  grantedById: string,
) {
  const now = new Date();
  const next = fromLondonDateTime(input.deadline)!; // the schema checked it
  const { studentId, reason = null } = input;
  const [assessment, existing] = await Promise.all([
    db.assessment.findUnique({
      where: { id: assessmentId },
      select: { status: true, deadline: true, module: { select: { programmeId: true } } },
    }),
    db.extension.findUnique({
      where: { studentId_assessmentId: { studentId, assessmentId } },
      select: { id: true, deadline: true },
    }),
  ]);
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  if (assessment.status === "DRAFT") throw new RuleError(DRAFT_DEADLINE);
  const eligible = await db.student.count({
    where: {
      id: studentId,
      status: "ENROLLED",
      programmeId: assessment.module.programmeId,
      createdAt: { lt: assessment.deadline },
    },
  });
  if (!eligible) {
    throw new ValidationError({
      studentId: ["Choose an enrolled student on this assessment's programme."],
    });
  }
  const problem = checkLaterDeadline(next, studentDeadline(assessment.deadline, existing), now);
  if (problem) throw new ValidationError({ deadline: [problem] });

  const data = { deadline: next, reason, grantedAt: now, grantedById };
  return db.$transaction(async (tx) => {
    if (existing) {
      const { count } = await tx.extension.updateMany({
        where: { id: existing.id, deadline: existing.deadline },
        data,
      });
      if (count === 0) throw new ConflictError(DEADLINE_RACE);
    } else {
      // A parallel first grant makes this fail on the unique (student, assessment) → 409.
      await tx.extension.create({ data: { ...data, studentId, assessmentId } });
    }
    await notify(tx, "EXTENSION_GRANTED", assessmentId, await studentUsers(tx, [studentId]));
    return { studentId, deadline: next };
  });
}

const RACE_MESSAGE = "Another upload for this assessment has just finished. Reload to see it.";

/**
 * A student uploads their work. The time that counts is when the upload reaches
 * the server, never the student's clock. The file is checked by content, stored
 * under a new server-made key, then the database row is written. If that write
 * fails, the new file is deleted; after a successful resubmission the old file is.
 */
export async function submitWork(studentId: string, assessmentId: string, upload: UploadedFile) {
  const now = new Date();
  const file = checkSubmissionFile(upload);
  if (!file.ok) throw new ValidationError({ file: [file.error] });

  const [student, assessment, existing, extension] = await Promise.all([
    db.student.findUnique({
      where: { id: studentId },
      select: { status: true, programmeId: true },
    }),
    db.assessment.findUnique({
      where: { id: assessmentId },
      select: { status: true, deadline: true, module: { select: { programmeId: true } } },
    }),
    db.submission.findUnique({
      where: { studentId_assessmentId: { studentId, assessmentId } },
      select: { id: true, submittedAt: true, storageKey: true, attemptCount: true },
    }),
    db.extension.findUnique({
      where: { studentId_assessmentId: { studentId, assessmentId } },
      select: { deadline: true },
    }),
  ]);
  // A draft doesn't exist as far as students are concerned.
  if (!student || !assessment || assessment.status === "DRAFT") {
    throw new NotFoundError("This assessment doesn't exist.");
  }

  const decision = decideSubmission({
    now,
    studentStatus: student.status,
    studentProgrammeId: student.programmeId,
    assessment: {
      ...assessment,
      programmeId: assessment.module.programmeId,
      // With an extension, work is on time (and replaceable) until the student's own deadline.
      deadline: studentDeadline(assessment.deadline, extension),
    },
    existing,
  });
  if (!decision.allowed) throw new RuleError(decision.reason);

  const storageKey = `submissions/${assessmentId}/${studentId}/${randomUUID()}.${file.extension}`;
  await saveFile(storageKey, upload.bytes);

  const data = {
    fileName: file.displayName,
    storageKey,
    mimeType: file.mimeType,
    sizeBytes: upload.bytes.length,
    submittedAt: now,
    isLate: decision.isLate,
  };
  try {
    if (existing) {
      // Only replaces the version the decision was about. A parallel upload that got
      // there first has changed attemptCount, so this one matches nothing.
      const { count } = await db.submission.updateMany({
        where: { id: existing.id, attemptCount: existing.attemptCount },
        data: { ...data, attemptCount: existing.attemptCount + 1 },
      });
      if (count === 0) throw new ConflictError(RACE_MESSAGE);
    } else {
      // A parallel first upload makes this fail on the unique (student, assessment) → 409.
      await db.submission.create({ data: { ...data, studentId, assessmentId } });
    }
  } catch (error) {
    await deleteFile(storageKey);
    throw error;
  }

  if (existing) {
    // The new file is safely recorded; a failure here only leaves an unused file.
    await deleteFile(existing.storageKey).catch((error) =>
      console.error("Couldn't delete a replaced submission file:", error),
    );
  }
  return {
    fileName: file.displayName,
    submittedAt: now,
    isLate: decision.isLate,
    attemptCount: (existing?.attemptCount ?? 0) + 1,
  };
}

/**
 * Posts under a published brief: an enrolled student who can see it, or one of the
 * module's tutors. The Registry reads but doesn't post (it views assessments read-only).
 * Anyone who can't see the assessment gets 404, as everywhere else.
 */
export async function postComment(
  viewer: { role: Role; userId: string; studentId: string | null },
  assessmentId: string,
  input: CommentInput,
) {
  if (viewer.role === "REGISTRY") {
    throw new ForbiddenError("The Registry can read the comments but not post them.");
  }
  if (viewer.studentId) {
    const student = await studentAccess(viewer.studentId, assessmentId);
    if (!student) throw new NotFoundError("This assessment doesn't exist.");
    if (student.status !== "ENROLLED") {
      throw new RuleError("Only enrolled students can post comments.");
    }
  } else {
    await requireAssessmentAccess(viewer, assessmentId);
    const { status } = await findAssessment(assessmentId);
    if (status === "DRAFT") {
      throw new RuleError("Students can't see a draft, so comments open once it's published.");
    }
  }
  return db.$transaction(async (tx) => {
    const comment = await tx.assessmentComment.create({
      data: { assessmentId, authorId: viewer.userId, body: input.body },
      select: { id: true, createdAt: true },
    });
    // A student's post is a question for the tutors; any post replies to the students
    // already in the thread. `notify` skips the author.
    if (viewer.studentId) {
      await notify(
        tx,
        "COMMENT_QUESTION",
        assessmentId,
        await tutorsOf(tx, assessmentId),
        viewer.userId,
      );
    }
    await notify(
      tx,
      "COMMENT_REPLY",
      assessmentId,
      await threadStudents(tx, assessmentId),
      viewer.userId,
    );
    return comment;
  });
}
