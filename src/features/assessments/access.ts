// Which assessments a member of staff may work on. The Registry sees every module;
// an academic only the modules the Registry has assigned them (ModuleTutor). Anything
// else answers 404, the same as an unknown id, so ids can't be probed.

import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";

export type StaffViewer = { role: Role; userId: string };

/**
 * The one definition: a where-clause for assessments this member of staff may see.
 * Fails closed: only the Registry sees everything; anyone else only modules they tutor.
 */
export function tutorScope(staff: StaffViewer): Prisma.AssessmentWhereInput {
  return staff.role === "REGISTRY"
    ? {}
    : { module: { tutors: { some: { userId: staff.userId } } } };
}

/** 404 unless the assessment exists and is on one of the academic's modules. */
export async function requireAssessmentAccess(staff: StaffViewer, assessmentId: string) {
  const found = await db.assessment.count({ where: { id: assessmentId, ...tutorScope(staff) } });
  if (!found) throw new NotFoundError("This assessment doesn't exist.");
}

/** Academics create assessments, or move a draft, only into their own modules. */
export async function requireModuleAccess(staff: StaffViewer, moduleId: string) {
  if (staff.role === "REGISTRY") return;
  const assigned = await db.moduleTutor.count({ where: { moduleId, userId: staff.userId } });
  if (!assigned) {
    throw new ValidationError({
      moduleId: ["You aren't assigned to this module. Ask the Registry to add you."],
    });
  }
}
