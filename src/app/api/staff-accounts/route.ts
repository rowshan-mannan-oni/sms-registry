import { z } from "zod";
import { listStaffAccounts } from "@/features/accounts/queries";
import { createStaffAccount } from "@/features/accounts/service";
import { staffAccountSchema } from "@/features/auth/schemas";
import { apiHandler, created, parseBody, parseQuery } from "@/lib/api";
import { pageParam } from "@/lib/paging";

const query = z.object({ page: pageParam });

/** GET /api/staff-accounts?page= : 20 staff accounts a page, with who created them, as `{ accounts, total, page, pageCount, pageSize }`. */
export const GET = apiHandler("REGISTRY", async (request) =>
  listStaffAccounts(parseQuery(request, query).page),
);

/** POST /api/staff-accounts : create an Academic account. Registry accounts come from the setup script only. */
export const POST = apiHandler("REGISTRY", async (request, { session }) =>
  created(
    await createStaffAccount(await parseBody(request, staffAccountSchema), "ACADEMIC", session),
  ),
);
