import { listStaffAccounts } from "@/features/accounts/queries";
import { createStaffAccount } from "@/features/accounts/service";
import { staffAccountSchema } from "@/features/auth/schemas";
import { apiHandler, created, parseBody } from "@/lib/api";

/** GET /api/staff-accounts : staff accounts with who created them. */
export const GET = apiHandler("REGISTRY", async () => listStaffAccounts());

/** POST /api/staff-accounts : create an Academic account. Registry accounts come from the setup script only. */
export const POST = apiHandler("REGISTRY", async (request, { session }) =>
  created(
    await createStaffAccount(await parseBody(request, staffAccountSchema), "ACADEMIC", session),
  ),
);
