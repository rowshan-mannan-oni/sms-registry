import { requireAssessmentAccess } from "@/features/assessments/access";
import { getAssessmentMarkHistory } from "@/features/results/queries";
import { apiHandler } from "@/lib/api";

/** GET /api/assessments/:id/marks/history : every change to this assessment's marks, newest first. */
export const GET = apiHandler<{ id: string }>("STAFF", async (_request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return getAssessmentMarkHistory(params.id);
});
