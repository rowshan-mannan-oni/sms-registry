import { requireAssessmentAccess } from "@/features/assessments/access";
import { assessmentStatusSchema } from "@/features/assessments/schemas";
import { setAssessmentStatus } from "@/features/assessments/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/assessments/:id/status : close to submissions, or reopen. */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return setAssessmentStatus(params.id, await parseBody(request, assessmentStatusSchema));
});
