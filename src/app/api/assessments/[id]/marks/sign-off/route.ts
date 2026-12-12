import { signOffSchema } from "@/features/results/schemas";
import { signOffMarks } from "@/features/results/service";
import { apiHandler, parseBody } from "@/lib/api";

/**
 * POST /api/assessments/:id/marks/sign-off : the Registry records the exam board's sign-off
 * of the draft marks, `{ boardDate, seenAt }`. 409 if a mark changed after `seenAt`.
 */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) =>
  signOffMarks(params.id, await parseBody(request, signOffSchema), session.userId),
);
