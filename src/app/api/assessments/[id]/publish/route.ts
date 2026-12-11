import { requireAssessmentAccess } from "@/features/assessments/access";
import { publishAssessment } from "@/features/assessments/service";
import { apiHandler } from "@/lib/api";

/** POST /api/assessments/:id/publish : students can see the brief and hand in work. */
export const POST = apiHandler<{ id: string }>(
  "ACADEMIC",
  async (_request, { params, session }) => {
    await requireAssessmentAccess(session, params.id);
    return publishAssessment(params.id);
  },
);
