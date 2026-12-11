import { setStaffAccountActive } from "@/features/accounts/service";
import { accountStatusSchema } from "@/features/auth/schemas";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/staff-accounts/:id/status : { active: false } deactivates, { active: true } reactivates. */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) => {
  const { active } = await parseBody(request, accountStatusSchema);
  return setStaffAccountActive(params.id, active, session);
});
