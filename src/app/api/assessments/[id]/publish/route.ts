import { publishAssessment } from "@/features/assessments/service";
import { apiHandler } from "@/lib/api";

/** POST /api/assessments/:id/publish : students can see the brief and hand in work. */
export const POST = apiHandler<{ id: string }>("ACADEMIC", async (_request, { params }) =>
  publishAssessment(params.id),
);
