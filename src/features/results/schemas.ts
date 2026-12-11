// Input shapes for marks and releasing results, shared by the forms and the API.

import { z } from "zod";
import { WithholdReason } from "@/generated/prisma/enums";
import { calendarDate } from "@/lib/schemas";

/**
 * The marksheet sends every row it shows: a whole number, or null for an empty cell.
 * Range and "can this be cleared" are business rules (`planMarkChange`), reported per student.
 */
export const marksheetSchema = z.object({
  marks: z
    .array(
      z.object({
        studentId: z.string().min(1),
        score: z.number().nullable(),
      }),
    )
    .max(1000, { error: "Save at most 1,000 marks at once." })
    .refine((rows) => new Set(rows.map((r) => r.studentId)).size === rows.length, {
      error: "Each student can appear only once.",
    }),
});

export type MarksheetInput = z.infer<typeof marksheetSchema>;

/** When the page was loaded: a mark changed after this means the user didn't see it. */
const seenAt = z.coerce.date({ error: "Reload the page and try again." });

/** An academic publishes an assessment's unreleased marks. */
export const publishMarksSchema = z.object({ seenAt });

/** The Registry records the exam board's sign-off of an assessment's marks. */
export const signOffSchema = z.object({
  seenAt,
  boardDate: calendarDate("Enter the date of the exam board."),
});

export type SignOffInput = z.infer<typeof signOffSchema>;

/** One mark instead of all of the student's: optional on both decisions. */
const markId = z.string().min(1).optional();

/**
 * The Registry, per student (or one of their marks, with `markId`): withhold with a reason
 * (and a note for "Other"), or lift the withhold. Overdue fees aren't a reason here: they hide results automatically.
 */
export const releaseSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("LIFT"), seenAt, markId }),
  z
    .object({
      decision: z.literal("WITHHELD"),
      seenAt,
      markId,
      reason: z.enum(WithholdReason).exclude(["OUTSTANDING_FEES"], { error: "Choose a reason." }),
      note: z
        .string()
        .trim()
        .max(500, { error: "Keep the note under 500 characters." })
        .optional()
        .transform((note) => note || undefined),
    })
    .refine((input) => input.reason !== "OTHER" || input.note, {
      error: "Say why the results are withheld.",
      path: ["note"],
    }),
]);

export type ReleaseInput = z.infer<typeof releaseSchema>;

/** Show (true) or hide again (false) a student's results while their fees are overdue. */
export const feeHoldWaiverSchema = z.object({ waived: z.union([z.boolean(), z.stringbool()]) });
