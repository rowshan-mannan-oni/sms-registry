import { requireAssessmentAccess } from "@/features/assessments/access";
import { moveDeadlineSchema } from "@/features/assessments/schemas";
import { moveDeadline } from "@/features/assessments/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/assessments/:id/deadline : move a published assessment's deadline later. */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return moveDeadline(params.id, await parseBody(request, moveDeadlineSchema), session.userId);
});
