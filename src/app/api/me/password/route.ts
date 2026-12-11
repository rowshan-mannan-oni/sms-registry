import { changeOwnPassword } from "@/features/accounts/service";
import { changePasswordSchema } from "@/features/auth/schemas";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/me/password : set your own password (the one route open while a temporary one is in use). */
export const POST = apiHandler(
  "SIGNED_IN",
  async (request, { session }) =>
    changeOwnPassword(session, await parseBody(request, changePasswordSchema)),
  { duringPasswordChange: true },
);
