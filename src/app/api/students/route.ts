import { enrolSchema, studentFiltersSchema } from "@/features/students/schemas";
import { listStudents } from "@/features/students/queries";
import { enrolStudent } from "@/features/students/service";
import { apiHandler, created, parseBody, parseQuery } from "@/lib/api";

/** GET /api/students?q=&programme=&status=&year=&page= : the staff student list. */
export const GET = apiHandler("STAFF", async (request) =>
  listStudents(parseQuery(request, studentFiltersSchema)),
);

/** POST /api/students : enrol a student. 201 with the new record and its temporary password. */
export const POST = apiHandler("STAFF", async (request, { session }) =>
  created(await enrolStudent(await parseBody(request, enrolSchema), session.userId)),
);
