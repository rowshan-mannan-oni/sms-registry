import { listAssessments } from "@/features/assessments/queries";
import { assessmentSchema } from "@/features/assessments/schemas";
import { createAssessment } from "@/features/assessments/service";
import { apiHandler, created, parseBody } from "@/lib/api";

/** GET /api/assessments : every assessment, with on-time and late counts. */
export const GET = apiHandler("STAFF", async () => listAssessments());

/** POST /api/assessments : create one. The deadline is UK time ("2027-01-15T12:00"). */
export const POST = apiHandler("ACADEMIC", async (request) =>
  created(await createAssessment(await parseBody(request, assessmentSchema))),
);
