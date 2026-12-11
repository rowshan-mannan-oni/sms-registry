import { getStudentMarks } from "@/features/results/queries";
import { releaseSchema } from "@/features/results/schemas";
import { releaseResults } from "@/features/results/service";
import { apiHandler, parseBody } from "@/lib/api";

/** GET /api/students/:id/results : every mark, with who entered and who released it. */
export const GET = apiHandler<{ id: string }>("REGISTRY", async (_request, { params }) =>
  getStudentMarks(params.id),
);

/**
 * POST /api/students/:id/results : publish or withhold the student's results,
 * `{ decision: "PUBLISHED" | "WITHHELD", reason?, note?, seenAt }`.
 */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) =>
  releaseResults(params.id, await parseBody(request, releaseSchema), session.userId),
);
