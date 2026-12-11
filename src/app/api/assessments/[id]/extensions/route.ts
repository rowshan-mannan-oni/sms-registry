import { requireAssessmentAccess } from "@/features/assessments/access";
import { extensionSchema } from "@/features/assessments/schemas";
import { grantExtension } from "@/features/assessments/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/assessments/:id/extensions : give one student a later deadline (or move theirs). */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return grantExtension(params.id, await parseBody(request, extensionSchema), session.userId);
});
