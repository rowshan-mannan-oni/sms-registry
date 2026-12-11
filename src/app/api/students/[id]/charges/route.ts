import { chargeSchema } from "@/features/fees/schemas";
import { addCharge } from "@/features/fees/service";
import { apiHandler, created, parseBody } from "@/lib/api";

/** POST /api/students/:id/charges : add a charge, or a credit (discount, scholarship). */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) =>
  created(await addCharge(params.id, await parseBody(request, chargeSchema), session.userId)),
);
