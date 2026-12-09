import { apiHandler } from "@/lib/api";

/** GET /api/me: who is signed in. 401 JSON if nobody is. */
export const GET = apiHandler("SIGNED_IN", async (_request, { session }) => session);
