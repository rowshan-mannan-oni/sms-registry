import { setTutorModules } from "@/features/accounts/service";
import { tutorModulesSchema } from "@/features/auth/schemas";
import { apiHandler, parseBody } from "@/lib/api";

/**
 * POST /api/staff-accounts/:id/modules : the modules an academic teaches, `{ moduleIds }`
 * (the whole set; an empty list removes them all).
 */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) => {
  const { moduleIds } = await parseBody(request, tutorModulesSchema);
  return setTutorModules(params.id, moduleIds, session.userId);
});
