// Input shapes for assessments, shared by the forms (browser) and the API (server).
// "The deadline is in the future" needs the server's clock, so that check is in the service.

import { z } from "zod";
import { AssessmentStatus } from "@/generated/prisma/enums";
import { fromLondonDateTime } from "@/lib/dates";
import { MAX_INSTRUCTIONS_LENGTH } from "./brief";

/** Close and reopen. A draft is published through its own route, and nothing goes back to draft. */
const PUBLISHED = [AssessmentStatus.OPEN, AssessmentStatus.CLOSED] as const;

const title = z
  .string()
  .trim()
  .min(1, { error: "Enter a title, e.g. “Coursework 1: Essay”." })
  .max(200, { error: "Keep the title under 200 characters." });
const moduleId = z.string().min(1, { error: "Choose a module." });
/** UK wall-clock time from a datetime-local input, e.g. "2027-01-15T12:00". */
const deadline = z
  .string()
  .min(1, { error: "Enter the deadline.", abort: true })
  .refine((value) => fromLondonDateTime(value) !== null, {
    error: "Enter a real date and time (UK time).",
  });

/**
 * Percent of the module mark, from a number input (a string in forms, a number in JSON).
 * Optional: an empty field leaves it as it is (not set yet, or unchanged when editing).
 */
const weightError = "Enter the weight as a whole number from 1 to 100.";
const weight = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce
    .number({ error: weightError })
    .int({ error: weightError })
    .min(1, { error: weightError })
    .max(100, { error: weightError })
    .optional(),
);

export const assessmentSchema = z.object({ title, moduleId, deadline, weight });

export type AssessmentInput = z.infer<typeof assessmentSchema>;

/**
 * Editing the brief. Module and deadline can only change while it's a draft, so the
 * form doesn't send them once it's published (the service refuses them then).
 */
export const briefSchema = z.object({
  title,
  instructions: z
    .string()
    // Trailing spaces and blank lines at the end mean nothing; leading indentation might.
    .overwrite((value) => value.trimEnd())
    .max(MAX_INSTRUCTIONS_LENGTH, {
      error: `Keep the instructions under ${MAX_INSTRUCTIONS_LENGTH.toLocaleString("en-GB")} characters, or attach them as a file.`,
    }),
  moduleId: moduleId.optional(),
  deadline: deadline.optional(),
  /** Can change at any time; module results are worked out on every read. */
  weight,
});

export type BriefInput = z.infer<typeof briefSchema>;

/** Moving a published assessment's deadline (only later; checked in the service). */
export const moveDeadlineSchema = z.object({ deadline });

export type MoveDeadlineInput = z.infer<typeof moveDeadlineSchema>;

/** A later deadline for one student. The reason is optional and staff-only. */
export const extensionSchema = z.object({
  studentId: z.string().min(1, { error: "Choose a student." }),
  deadline,
  reason: z
    .string()
    .trim()
    .max(500, { error: "Keep the reason under 500 characters." })
    .transform((value) => value || undefined)
    .optional(),
});

export type ExtensionInput = z.infer<typeof extensionSchema>;

export const assessmentStatusSchema = z.object({
  to: z.enum(PUBLISHED),
  /** The status the member of staff saw; if it changed meanwhile, the change is refused. */
  expectedFrom: z.enum(PUBLISHED),
});

export type AssessmentStatusInput = z.infer<typeof assessmentStatusSchema>;

/** A question or answer under the brief: plain text. */
export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, { error: "Write your question or comment." })
    .max(2000, { error: "Keep it under 2,000 characters." }),
});

export type CommentInput = z.infer<typeof commentSchema>;
