import type { AssessmentStatus, EnrolmentStatus } from "@/generated/prisma/enums";
import { MAX_UPLOAD_BYTES, SUBMISSION_FILE_TYPES } from "@/lib/config";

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
 * The deadline that applies to one student: the later of the assessment's and their
 * extension, so moving the assessment's deadline past an extension never shortens it.
 */
export function studentDeadline(deadline: Date, extension: { deadline: Date } | null): Date {
  return extension && extension.deadline > deadline ? extension.deadline : deadline;
}

/**
 * Moving a deadline or granting an extension: only ever later, and in the future, so no
 * student is caught out by an earlier one. Null when allowed, otherwise why not.
 */
export function checkLaterDeadline(next: Date, current: Date, now: Date): string | null {
  if (next <= now) return "The new deadline must be in the future.";
  if (next <= current) return "The new deadline must be later than the current one.";
  return null;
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

type Extension = keyof typeof SUBMISSION_FILE_TYPES;

export type UploadedFile = { name: string; type: string; bytes: Uint8Array };

export type FileCheck =
  | { ok: true; extension: Extension; mimeType: string; displayName: string }
  | { ok: false; error: string };

const PDF_SIGNATURE = "%PDF-";
const ZIP_SIGNATURE = "PK\x03\x04";

/**
 * Checks an uploaded coursework file: size, extension, declared type, and the
 * bytes themselves, because a renamed .exe still has a .pdf name and the type the
 * browser reports comes from the name. The stored MIME type is ours, not the browser's.
 */
export function checkSubmissionFile(file: UploadedFile): FileCheck {
  if (file.bytes.length === 0)
    return { ok: false, error: "The file is empty. Choose your finished file." };
  if (file.bytes.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `The file is ${megabytes(file.bytes.length)}. The limit is ${megabytes(MAX_UPLOAD_BYTES)}.`,
    };
  }

  const displayName = cleanFileName(file.name);
  const extension = displayName.split(".").pop()?.toLowerCase() ?? "";
  if (!isExtension(extension)) return { ok: false, error: "Upload a PDF or a Word (.docx) file." };

  const mimeType = SUBMISSION_FILE_TYPES[extension];
  // Some browsers send no type, or a generic one; the content check below still applies.
  const declaredOk = ["", "application/octet-stream", mimeType].includes(file.type);
  if (!declaredOk || !hasSignature(extension, file.bytes)) {
    return {
      ok: false,
      error: `This file's contents aren't a real ${extension === "pdf" ? "PDF" : "Word document"}. Save it again as .${extension} and retry.`,
    };
  }
  return { ok: true, extension, mimeType, displayName };
}

function isExtension(value: string): value is Extension {
  return Object.hasOwn(SUBMISSION_FILE_TYPES, value);
}

function hasSignature(extension: Extension, bytes: Uint8Array): boolean {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (extension === "pdf") return text.subarray(0, 5).toString("latin1") === PDF_SIGNATURE;
  // A .docx is a ZIP. Any ZIP would pass the signature, so also look for the Word part,
  // whose name ZIP stores uncompressed.
  return (
    text.subarray(0, 4).toString("latin1") === ZIP_SIGNATURE && text.includes("word/document.xml")
  );
}

/**
 * The name shown to staff and used for downloads. Folders, control characters and
 * invisible formatting characters (like the right-to-left override used to disguise
 * "exe" as "fdp") are removed. Files are stored under a server-made key, never this name.
 */
export function cleanFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const clean = base
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();
  if (clean.length <= 150) return clean;
  const dot = clean.lastIndexOf(".");
  const extension = dot > 0 ? clean.slice(dot) : "";
  return clean.slice(0, 150 - extension.length) + extension;
}

/** Rounded up, so a file just over the limit never reads as "4.0 MB". Whole numbers drop the ".0". */
function megabytes(bytes: number): string {
  return `${Math.ceil((bytes / 1024 / 1024) * 10) / 10} MB`;
}
