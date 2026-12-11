import { getStudentAccount } from "@/features/fees/queries";
import { apiHandler } from "@/lib/api";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";

/** GET /api/students/:id/fees : charges, payments (voided too) and the live balance. */
export const GET = apiHandler<{ id: string }>("REGISTRY", async (_request, { params }) => {
  const exists = await db.student.count({ where: { id: params.id } });
  if (!exists) throw new NotFoundError("This student doesn't exist.");
  return getStudentAccount(params.id, { includeVoided: true });
});
