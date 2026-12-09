import { z } from "zod";

// Only shape and size are checked: a wrongly formatted email simply won't match an
// account, and the error stays the same generic message either way.
export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  // The upper limit stops a huge input from tying up the (deliberately slow) hash.
  password: z.string().min(1).max(256),
});
