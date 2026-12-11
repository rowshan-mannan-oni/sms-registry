import { getStudentRecord } from "@/features/students/queries";
import { studentDetailsSchema } from "@/features/students/schemas";
import { updateStudentDetails } from "@/features/students/service";
import { apiHandler, parseBody } from "@/lib/api";
import { NotFoundError } from "@/lib/errors";

type Params = { id: string };

/** GET /api/students/:id : one student's record and status history. */
export const GET = apiHandler<Params>("REGISTRY", async (_request, { params }) => {
  const student = await getStudentRecord(params.id);
  if (!student) throw new NotFoundError("This student doesn't exist.");
  return student;
});

/** PATCH /api/students/:id : correct name, email or date of birth. */
export const PATCH = apiHandler<Params>("REGISTRY", async (request, { params }) =>
  updateStudentDetails(params.id, await parseBody(request, studentDetailsSchema)),
);
