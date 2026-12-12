// Use cases that change modules.

import { db } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import type { ModuleInput } from "./schemas";

/**
 * Adds a module to a programme, recording who added it. A code already in use is refused
 * by the unique index (409 on the code field). It starts with no tutors: the Registry
 * assigns them on the Accounts page.
 */
export async function createModule(input: ModuleInput, createdById: string) {
  const programme = await db.programme.count({ where: { id: input.programmeId } });
  if (!programme) throw new ValidationError({ programmeId: ["Choose a programme from the list."] });
  return db.module.create({
    data: { ...input, createdById },
    select: { id: true, code: true, title: true },
  });
}
