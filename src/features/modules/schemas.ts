// Input shape for a new module, shared by the form (browser) and the API (server).

import { z } from "zod";

const creditsError = "Enter the credits as a whole number from 1 to 120.";

export const moduleSchema = z.object({
  /** UK-style codes: 2–4 letters and 4 digits, stored in capitals (cs4003 → CS4003). */
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,4}\d{4}$/, { error: "Use 2–4 letters then 4 digits, e.g. CS4003." }),
  title: z
    .string()
    .trim()
    .min(1, { error: "Enter a title, e.g. “Web Development”." })
    .max(200, { error: "Keep the title under 200 characters." }),
  programmeId: z.string().min(1, { error: "Choose a programme." }),
  /** A whole year is 120 credits, so no single module can be worth more. */
  credits: z.coerce
    .number({ error: creditsError })
    .int({ error: creditsError })
    .min(1, { error: creditsError })
    .max(120, { error: creditsError }),
});

export type ModuleInput = z.infer<typeof moduleSchema>;
