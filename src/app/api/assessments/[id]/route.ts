import { getAssessmentDetail } from "@/features/assessments/queries";
import { briefSchema } from "@/features/assessments/schemas";
import { updateBrief } from "@/features/assessments/service";
import { apiHandler, parseBody } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

/** GET /api/assessments/:id : submissions, and enrolled students who haven't submitted. */
export const GET = apiHandler<{ id: string }>("STAFF", async (_request, { params }) => {
  const assessment = await getAssessmentDetail(params.id);
  if (!assessment) throw new NotFoundError("This assessment doesn't exist.");
  return assessment;
});

/** PATCH /api/assessments/:id : the brief (title, instructions; module and deadline while a draft). */
export const PATCH = apiHandler<{ id: string }>("ACADEMIC", async (request, { params }) =>
  updateBrief(params.id, await parseBody(request, briefSchema)),
);
