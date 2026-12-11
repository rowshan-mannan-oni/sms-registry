import { getAssessmentDetail } from "@/features/assessments/queries";
import { apiHandler } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

/** GET /api/assessments/:id : submissions, and enrolled students who haven't submitted. */
export const GET = apiHandler<{ id: string }>("STAFF", async (_request, { params }) => {
  const assessment = await getAssessmentDetail(params.id);
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  return assessment;
});
