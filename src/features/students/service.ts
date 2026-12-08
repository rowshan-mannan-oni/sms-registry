import type { Prisma } from "@/generated/prisma/client";
import { formatStudentNumber } from "./rules";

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
