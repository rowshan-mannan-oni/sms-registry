import { requireAssessmentAccess } from "@/features/assessments/access";
import { publishMarksSchema } from "@/features/results/schemas";
import { publishMarks } from "@/features/results/service";
import { apiHandler, parseBody } from "@/lib/api";

/**
 * POST /api/assessments/:id/marks/publish : release the unreleased marks, `{ seenAt }`.
 * 409 if a mark changed after `seenAt`; students with overdue fees still don't see them.
 */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  const { seenAt } = await parseBody(request, publishMarksSchema);
  return publishMarks(params.id, seenAt, session.userId);
});
