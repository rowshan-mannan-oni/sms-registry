import { requireAssessmentAccess } from "@/features/assessments/access";
import { getMarksheet } from "@/features/results/queries";
import { marksheetSchema } from "@/features/results/schemas";
import { saveMarks } from "@/features/results/service";
import { apiHandler, parseBody } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

/** GET /api/assessments/:id/marks : the marksheet (students, submissions, marks). */
export const GET = apiHandler<{ id: string }>("STAFF", async (_request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  const rows = await getMarksheet(params.id);
  if (!rows) throw new NotFoundError("This assessment doesn't exist.");
  return rows;
});

/**
 * POST /api/assessments/:id/marks : save the marksheet, `{ marks: [{ studentId, score }] }`
 * with score 0–100 or null for an empty cell. All or nothing; errors keyed by student id.
 */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (request, { params, session }) => {
  await requireAssessmentAccess(session, params.id);
  return saveMarks(params.id, await parseBody(request, marksheetSchema), session.userId);
});
