import { feeHoldWaiverSchema } from "@/features/results/schemas";
import { setFeeHoldWaiver } from "@/features/results/service";
import { apiHandler, parseBody } from "@/lib/api";

/**
 * POST /api/students/:id/fee-hold : `{ waived: true }` shows the student's published
 * results despite overdue fees; `{ waived: false }` hides them again.
 */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) => {
  const { waived } = await parseBody(request, feeHoldWaiverSchema);
  return setFeeHoldWaiver(params.id, waived, session.userId);
});
