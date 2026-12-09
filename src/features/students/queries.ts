// Read-only queries for pages. Each selects only the fields its page shows.

import type { EnrolmentStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

/** The fields shown in the folder-tab header of a student record. */
export function getStudentHeader(studentId: string) {
  return db.student.findUnique({
    where: { id: studentId },
    select: {
      studentNumber: true,
      fullName: true,
      academicYear: true,
      feeStatus: true,
      status: true,
      programme: { select: { name: true } },
    },
  });
}

/** How many students in a session have each status. Statuses with none are absent. */
export async function countStudentsByStatus(
  academicYear: string,
): Promise<Partial<Record<EnrolmentStatus, number>>> {
  const groups = await db.student.groupBy({
    by: ["status"],
    where: { academicYear },
    _count: { _all: true },
  });
  return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
}
