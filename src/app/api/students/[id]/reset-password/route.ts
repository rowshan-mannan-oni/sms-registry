import { resetStudentPassword } from "@/features/accounts/service";
import { apiHandler } from "@/lib/api";

/** POST /api/students/:id/reset-password : a new one-time password for the student's login. */
export const POST = apiHandler<{ id: string }>("REGISTRY", async (_request, { params, session }) =>
  resetStudentPassword(params.id, session),
);
