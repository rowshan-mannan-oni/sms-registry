// Input shapes for assessments, shared by the forms (browser) and the API (server).
// "The deadline is in the future" needs the server's clock, so that check is in the service.

import { z } from "zod";
import { AssessmentStatus } from "@/generated/prisma/enums";
import { fromLondonDateTime } from "@/lib/dates";

const STATUSES = Object.values(AssessmentStatus) as [AssessmentStatus, ...AssessmentStatus[]];

export const assessmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Enter a title, e.g. “Coursework 1: Essay”." })
    .max(200, { error: "Keep the title under 200 characters." }),
  moduleId: z.string().min(1, { error: "Choose a module." }),
  /** UK wall-clock time from a datetime-local input, e.g. "2027-01-15T12:00". */
  deadline: z
    .string()
    .min(1, { error: "Enter the deadline.", abort: true })
    .refine((value) => fromLondonDateTime(value) !== null, {
      error: "Enter a real date and time (UK time).",
    }),
});

export type AssessmentInput = z.infer<typeof assessmentSchema>;

export const assessmentStatusSchema = z.object({
  to: z.enum(STATUSES),
  /** The status the member of staff saw; if it changed meanwhile, the change is refused. */
  expectedFrom: z.enum(STATUSES),
});

export type AssessmentStatusInput = z.infer<typeof assessmentStatusSchema>;
