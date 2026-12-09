// Use cases that change assessments and submissions.

import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { fromLondonDateTime } from "@/lib/dates";
import { ConflictError, NotFoundError, RuleError, ValidationError } from "@/lib/errors";
import { deleteFile, saveFile } from "@/lib/storage";
import { checkSubmissionFile, decideSubmission, type UploadedFile } from "./rules";
import type { AssessmentInput, AssessmentStatusInput } from "./schemas";

export async function createAssessment(input: AssessmentInput) {
  const deadline = fromLondonDateTime(input.deadline)!; // the schema checked it
  const fields: Record<string, string[]> = {};
  if (deadline <= new Date()) fields.deadline = ["The deadline must be in the future."];
  const moduleExists = await db.module.count({ where: { id: input.moduleId } });
  if (!moduleExists) fields.moduleId = ["Choose a module from the list."];
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  return db.assessment.create({
    data: { title: input.title, moduleId: input.moduleId, deadline },
    select: { id: true, title: true, deadline: true },
  });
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

  const [student, assessment, existing] = await Promise.all([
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
  ]);
  if (!student || !assessment) throw new NotFoundError("This assessment doesn't exist.");

  const decision = decideSubmission({
    now,
    studentStatus: student.status,
    studentProgrammeId: student.programmeId,
    assessment: { ...assessment, programmeId: assessment.module.programmeId },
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
