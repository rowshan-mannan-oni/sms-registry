import { z } from "zod";
import { requireModuleAccess } from "@/features/assessments/access";
import { listAssessments } from "@/features/assessments/queries";
import { assessmentSchema } from "@/features/assessments/schemas";
import { createAssessment } from "@/features/assessments/service";
import { apiHandler, created, parseBody, parseQuery } from "@/lib/api";
import { pageParam } from "@/lib/paging";

const query = z.object({ page: pageParam });

/**
 * GET /api/assessments?page= : assessments (an academic's own modules only), with on-time and
 * late counts, as `{ current, closed, closedPaging }`: drafts and open ones in full, closed
 * ones 20 a page (most recent first).
 */
export const GET = apiHandler("STAFF", async (request, { session }) =>
  listAssessments(session, parseQuery(request, query).page),
);

/** POST /api/assessments : create one. The deadline is UK time ("2027-01-15T12:00"). */
export const POST = apiHandler("ACADEMIC", async (request, { session }) => {
  const input = await parseBody(request, assessmentSchema);
  await requireModuleAccess(session, input.moduleId);
  return created(await createAssessment(input));
});
