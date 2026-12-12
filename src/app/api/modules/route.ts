import { listAllModules } from "@/features/modules/queries";
import { moduleSchema } from "@/features/modules/schemas";
import { createModule } from "@/features/modules/service";
import { apiHandler, created, parseBody } from "@/lib/api";

/** GET /api/modules : every module, with its programme, tutors and how many assessments. */
export const GET = apiHandler("REGISTRY", async () => listAllModules());

/** POST /api/modules : `{ code, title, programmeId, credits }`. A used code is 409. */
export const POST = apiHandler("REGISTRY", async (request, { session }) =>
  created(await createModule(await parseBody(request, moduleSchema), session.userId)),
);
