import { statusChangeSchema } from "@/features/students/schemas";
import { changeStatus } from "@/features/students/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/students/:id/status : change enrolment status (recorded in the history). */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (request, { params, session }) =>
  changeStatus(params.id, await parseBody(request, statusChangeSchema), session.userId),
);
