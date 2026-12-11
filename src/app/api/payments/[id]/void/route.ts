import { voidPaymentSchema } from "@/features/fees/schemas";
import { voidPayment } from "@/features/fees/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/payments/:id/void : void a payment with a reason. It is never deleted. */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) => {
  const { reason } = await parseBody(request, voidPaymentSchema);
  return voidPayment(params.id, reason, session.userId);
});
