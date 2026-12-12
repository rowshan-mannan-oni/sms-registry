// Read-only queries for modules.

import type { StaffViewer } from "@/features/assessments/access";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { pageWindow } from "@/lib/paging";

/** The modules a member of staff may open: every one for the Registry, an academic's own. */
function moduleScope(staff: StaffViewer): Prisma.ModuleWhereInput {
  return staff.role === "REGISTRY" ? {} : { tutors: { some: { userId: staff.userId } } };
}

const tutors = {
  orderBy: { user: { name: "asc" } },
  select: { user: { select: { name: true } } },
} as const;

/** One page of the modules this member of staff may open, by code, with tutors and assessments. */
export async function listModules(staff: StaffViewer, requestedPage = 1) {
  const where = moduleScope(staff);
  const { skip, ...paging } = pageWindow(await db.module.count({ where }), requestedPage);
  const modules = await db.module.findMany({
    where,
    orderBy: { code: "asc" },
    skip,
    take: paging.pageSize,
    select: {
      id: true,
      code: true,
      title: true,
      credits: true,
      createdAt: true,
      createdBy: { select: { name: true } },
      programme: { select: { code: true, name: true } },
      tutors,
      _count: { select: { assessments: true } },
    },
  });
  return { modules, ...paging };
}

export type ModuleRow = Awaited<ReturnType<typeof listModules>>["modules"][number];

/** One module for its page. Null if it doesn't exist or isn't the academic's (404). */
export function getModule(moduleId: string, staff: StaffViewer) {
  return db.module.findFirst({
    where: { id: moduleId, ...moduleScope(staff) },
    select: {
      id: true,
      code: true,
      title: true,
      credits: true,
      programme: { select: { code: true, name: true } },
      tutors,
    },
  });
}

/** The modules of a student's programme, by code, with their tutors. */
export function listStudentModules(studentId: string) {
  return db.module.findMany({
    where: { programme: { students: { some: { id: studentId } } } },
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, credits: true, tutors },
  });
}

/** One module, if it's on the student's programme; null otherwise (404). */
export function getStudentModule(studentId: string, moduleId: string) {
  return db.module.findFirst({
    where: { id: moduleId, programme: { students: { some: { id: studentId } } } },
    select: { id: true, code: true, title: true, credits: true, tutors },
  });
}
