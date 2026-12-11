// Use cases that change student records. Each one runs in a transaction, so a
// failure part-way leaves nothing half-done.

import { generateTemporaryPassword, hashPassword } from "@/features/auth/password";
import { tuitionDescription, tuitionDueDate, tuitionFeePence } from "@/features/fees/rules";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_ENROLMENT_AGE, MIN_ENROLMENT_AGE } from "@/lib/config";
import { db } from "@/lib/db";
import { dateOnly, todayInLondon } from "@/lib/dates";
import {
  ConflictError,
  NotFoundError,
  RuleError,
  ValidationError,
  type FieldErrors,
} from "@/lib/errors";
import { ENROLMENT_STATUS } from "./display";
import {
  checkStatusChange,
  enrollableSessions,
  formatStudentNumber,
  isPlausibleEnrolmentAge,
  sessionStartYear,
} from "./rules";
import type { EnrolInput, StatusChangeInput, StudentDetailsInput } from "./schemas";

/**
 * Reserves the next student number for an intake year, e.g. SMS-2026-0042.
 *
 * Must run inside the same transaction that creates the student. The upsert is a
 * single atomic INSERT ... ON CONFLICT DO UPDATE, and the counter row stays locked
 * until the transaction ends, so two simultaneous enrolments can never get the
 * same number. If the enrolment fails, the transaction rolls back and the number
 * is released.
 */
export async function allocateStudentNumber(
  tx: Prisma.TransactionClient,
  intakeYear: number,
): Promise<string> {
  const counter = await tx.studentNumberCounter.upsert({
    where: { year: intakeYear },
    create: { year: intakeYear, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return formatStudentNumber(intakeYear, counter.lastNumber);
}

function checkDateOfBirth(dateOfBirth: Date, today: Date, fields: FieldErrors) {
  if (!isPlausibleEnrolmentAge(dateOfBirth, today)) {
    fields.dateOfBirth = [
      `Check the date of birth: students must be ${MIN_ENROLMENT_AGE} to ${MAX_ENROLMENT_AGE} years old.`,
    ];
  }
}

/**
 * Enrols a student. In one transaction: the student number, the record, the first
 * status-history entry, the session's tuition charge and the student's login.
 * Returns the temporary password; it's shown to staff once and never stored readably.
 */
export async function enrolStudent(input: EnrolInput, staffUserId: string) {
  const today = todayInLondon();
  const dateOfBirth = dateOnly(input.dateOfBirth);

  const fields: FieldErrors = {};
  checkDateOfBirth(dateOfBirth, today, fields);
  if (!enrollableSessions(today).includes(input.academicYear)) {
    fields.academicYear = ["Choose the current or the next session."];
  }
  const programme = await db.programme.findUnique({
    where: { id: input.programmeId },
    select: { homeFeePence: true, internationalFeePence: true },
  });
  if (!programme) fields.programmeId = ["Choose a programme from the list."];
  if (Object.keys(fields).length > 0 || !programme) throw new ValidationError(fields);

  const temporaryPassword = generateTemporaryPassword();
  // Hashing is deliberately slow (~100 ms), so it's done before the transaction opens.
  const passwordHash = await hashPassword(temporaryPassword);
  const intakeYear = sessionStartYear(input.academicYear);
  const tuition = {
    amountPence: tuitionFeePence(programme, input.feeStatus),
    dueDate: tuitionDueDate(intakeYear, today),
  };

  const student = await db.$transaction(async (tx) =>
    tx.student.create({
      data: {
        studentNumber: await allocateStudentNumber(tx, intakeYear),
        fullName: input.fullName,
        email: input.email,
        dateOfBirth,
        programmeId: input.programmeId,
        academicYear: input.academicYear,
        feeStatus: input.feeStatus,
        status: "ENROLLED",
        statusChanges: { create: { toStatus: "ENROLLED", changedById: staffUserId } },
        feeCharges: {
          create: {
            type: "TUITION",
            academicYear: input.academicYear,
            description: tuitionDescription(input.academicYear, input.feeStatus),
            ...tuition,
          },
        },
        user: {
          create: {
            email: input.email,
            role: "STUDENT",
            passwordHash,
            mustChangePassword: true,
            accountEvents: { create: { action: "CREATED", actorId: staffUserId } },
          },
        },
      },
      select: { id: true, studentNumber: true, fullName: true, email: true },
    }),
  );

  return { ...student, temporaryPassword, tuition };
}

/** Corrects name, email or date of birth. The login email follows the record's email. */
export async function updateStudentDetails(studentId: string, input: StudentDetailsInput) {
  const dateOfBirth = dateOnly(input.dateOfBirth);
  const fields: FieldErrors = {};
  checkDateOfBirth(dateOfBirth, todayInLondon(), fields);
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);

  return db.$transaction(async (tx) => {
    // Throws P2025 (→ 404) if the student doesn't exist, P2002 (→ 409) if the email is taken.
    const student = await tx.student.update({
      where: { id: studentId },
      data: { fullName: input.fullName, email: input.email, dateOfBirth },
      select: { id: true, fullName: true, email: true },
    });
    await tx.user.updateMany({ where: { studentId }, data: { email: input.email } });
    return student;
  });
}

/**
 * Moves a student to a new status and records it in the history.
 *
 * `expectedFrom` is the status the member of staff was looking at. The update only
 * applies if the record still has that status, so if two people act at once, the
 * second is told the record changed instead of silently overwriting it.
 */
export async function changeStatus(
  studentId: string,
  input: StatusChangeInput,
  staffUserId: string,
) {
  const { expectedFrom, to } = input;
  const reason = input.reason || null;

  const check = checkStatusChange(expectedFrom, to, reason);
  if (!check.ok) throw new RuleError(check.error);

  return db.$transaction(async (tx) => {
    const { count } = await tx.student.updateMany({
      where: { id: studentId, status: expectedFrom },
      data: { status: to },
    });
    if (count === 0) {
      const current = await tx.student.findUnique({
        where: { id: studentId },
        select: { status: true },
      });
      if (!current) throw new NotFoundError("This student doesn't exist.");
      throw new ConflictError(
        `Someone else has just changed this student's status to ${ENROLMENT_STATUS[current.status].label.toLowerCase()}. Reload the page to see the latest record.`,
      );
    }
    await tx.statusChange.create({
      data: { studentId, fromStatus: expectedFrom, toStatus: to, reason, changedById: staffUserId },
    });
    return { status: to };
  });
}
