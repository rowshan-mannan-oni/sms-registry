// Read-only queries for pages and API routes. Each selects only the fields it shows.

import type { Prisma } from "@/generated/prisma/client";
import type { EnrolmentStatus } from "@/generated/prisma/enums";
import { PAGE_SIZE } from "@/lib/config";
import { db } from "@/lib/db";
import type { StudentFilters } from "./schemas";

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

/**
 * The staff student list: search by name, email or student number (partial, any
 * case), filter by programme / status / session, 20 per page, sorted by name.
 * A page past the end shows the last page instead of an empty list.
 */
export async function listStudents(filters: StudentFilters) {
  // Prisma passes `contains` to ILIKE without escaping, so "%" or "_" would match everyone.
  const q = filters.q?.replace(/[\\%_]/g, "\\$&");
  const where: Prisma.StudentWhereInput = {
    programmeId: filters.programme,
    status: filters.status,
    academicYear: filters.year,
    ...(q && {
      OR: (["fullName", "email", "studentNumber"] as const).map((field) => ({
        [field]: { contains: q, mode: "insensitive" as const },
      })),
    }),
  };

  const total = await db.student.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);

  const students = await db.student.findMany({
    where,
    orderBy: [{ fullName: "asc" }, { studentNumber: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      email: true,
      academicYear: true,
      status: true,
      programme: { select: { code: true, name: true } },
    },
  });

  return { students, total, page, pageCount, pageSize: PAGE_SIZE };
}

export type StudentListItem = Awaited<ReturnType<typeof listStudents>>["students"][number];

/** Everything the staff record page shows about a student. */
export function getStudentRecord(studentId: string) {
  return db.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      email: true,
      dateOfBirth: true,
      academicYear: true,
      feeStatus: true,
      status: true,
      createdAt: true,
      feeHoldWaivedAt: true,
      feeHoldWaivedBy: { select: { name: true } },
      programme: { select: { code: true, name: true } },
      statusChanges: {
        orderBy: { changedAt: "desc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          reason: true,
          changedAt: true,
          changedBy: { select: { name: true } },
        },
      },
    },
  });
}

export type StudentRecord = NonNullable<Awaited<ReturnType<typeof getStudentRecord>>>;

/** Programmes for filters and the enrolment form, with fees for the form's preview. */
export function listProgrammes() {
  return db.programme.findMany({
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, homeFeePence: true, internationalFeePence: true },
  });
}

/** Sessions that have students, newest first, for the session filter. */
export async function listSessions(): Promise<string[]> {
  const rows = await db.student.findMany({
    distinct: ["academicYear"],
    select: { academicYear: true },
    orderBy: { academicYear: "desc" },
  });
  return rows.map((row) => row.academicYear);
}
