// Read-only queries for modules.

import { db } from "@/lib/db";
import { pageWindow } from "@/lib/paging";

/** One page of modules for the Registry's Modules page, by code, with tutors and assessments. */
export async function listModules(requestedPage = 1) {
  const { skip, ...paging } = pageWindow(await db.module.count(), requestedPage);
  const modules = await db.module.findMany({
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
      tutors: { orderBy: { user: { name: "asc" } }, select: { user: { select: { name: true } } } },
      _count: { select: { assessments: true } },
    },
  });
  return { modules, ...paging };
}

export type ModuleRow = Awaited<ReturnType<typeof listModules>>["modules"][number];
