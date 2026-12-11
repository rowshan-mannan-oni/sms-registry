import { paymentSchema } from "@/features/fees/schemas";
import { recordPayment } from "@/features/fees/service";
import { apiHandler, created, parseBody } from "@/lib/api";

/** POST /api/students/:id/payments : record money received. */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) =>
  created(await recordPayment(params.id, await parseBody(request, paymentSchema), session.userId)),
);
