import { z } from "zod";
import { listModules } from "@/features/modules/queries";
import { moduleSchema } from "@/features/modules/schemas";
import { createModule } from "@/features/modules/service";
import { apiHandler, created, parseBody, parseQuery } from "@/lib/api";
import { pageParam } from "@/lib/paging";

const query = z.object({ page: pageParam });

/** GET /api/modules?page= : 20 modules a page (an academic's own; every one for the Registry), with programme, tutors and assessment count, as `{ modules, total, page, pageCount, pageSize }`. */
export const GET = apiHandler("STAFF", async (request, { session }) =>
  listModules(session, parseQuery(request, query).page),
);

/** POST /api/modules : `{ code, title, programmeId, credits }`. A used code is 409. */
export const POST = apiHandler("REGISTRY", async (request, { session }) =>
  created(await createModule(await parseBody(request, moduleSchema), session.userId)),
);
