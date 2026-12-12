import { z } from "zod";
import { markAllRead } from "@/features/notifications/service";
import { apiHandler, parseBody } from "@/lib/api";

/** POST /api/notifications/read : `{}` marks all of the user's notifications read, as `{ read }`. */
export const POST = apiHandler("SIGNED_IN", async (request, { session }) => {
  await parseBody(request, z.object({}));
  return markAllRead(session);
});
