import { resetStaffPassword } from "@/features/accounts/service";
import { apiHandler } from "@/lib/api";

/** POST /api/staff-accounts/:id/reset-password : one-time password, signed out everywhere. */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (_request, { params, session }) =>
  resetStaffPassword(params.id, session),
);
