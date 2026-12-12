// Read-only queries for modules.

import { db } from "@/lib/db";

/** Every module for the Registry's Modules page, by code, with its tutors and assessments. */
export function listAllModules() {
  return db.module.findMany({
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      title: true,
      credits: true,
      createdAt: true,
      createdBy: { select: { name: true } },
      programme: { select: { code: true, name: true } },
      tutors: { orderBy: { user: { name: "asc" } }, select: { user: { select: { name: true } } } },
      _count: { select: { assessments: true } },
    },
  });
}

export type ModuleRow = Awaited<ReturnType<typeof listAllModules>>[number];
