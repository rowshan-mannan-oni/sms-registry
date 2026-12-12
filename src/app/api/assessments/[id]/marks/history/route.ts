import { z } from "zod";
import { requireAssessmentAccess } from "@/features/assessments/access";
import { getAssessmentMarkHistory } from "@/features/results/queries";
import { apiHandler, parseQuery } from "@/lib/api";
import { cursorParam } from "@/lib/paging";

const query = z.object({ before: cursorParam });

/**
 * GET /api/assessments/:id/marks/history?before= : 20 changes to this assessment's marks,
 * newest first, as `{ events, older }`. Pass `older` as `before` for the next page.
 */
export const GET = apiHandler<{ id: string }>("STAFF", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return getAssessmentMarkHistory(params.id, parseQuery(request, query).before);
});
