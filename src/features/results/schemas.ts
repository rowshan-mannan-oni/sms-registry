// Input shapes for marks and releasing results, shared by the forms and the API.

import { z } from "zod";
import { WithholdReason } from "@/generated/prisma/enums";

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

/** When the page was loaded: a mark changed after this means the officer didn't see it. */
const seenAt = z.coerce.date({ error: "Reload the page and try again." });

/** Per student: publish everything, or withhold with a reason (and a note for "Other"). */
export const releaseSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("PUBLISHED"), seenAt }),
  z
    .object({
      decision: z.literal("WITHHELD"),
      seenAt,
      reason: z.enum(WithholdReason, { error: "Choose a reason." }),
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
