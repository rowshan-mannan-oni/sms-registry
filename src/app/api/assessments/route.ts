import { requireModuleAccess } from "@/features/assessments/access";
import { listAssessments } from "@/features/assessments/queries";
import { assessmentSchema } from "@/features/assessments/schemas";
import { createAssessment } from "@/features/assessments/service";
import { apiHandler, created, parseBody } from "@/lib/api";

/** GET /api/assessments : assessments (an academic's own modules only), with on-time and late counts. */
export const GET = apiHandler("STAFF", async (_request, { session }) => listAssessments(session));

/** POST /api/assessments : create one. The deadline is UK time ("2027-01-15T12:00"). */
export const POST = apiHandler("ACADEMIC", async (request, { session }) => {
  const input = await parseBody(request, assessmentSchema);
  await requireModuleAccess(session, input.moduleId);
  return created(await createAssessment(input));
});
