// Input shapes for students, shared by the forms (browser) and the API (server).
// Checks that depend on today's date (age, which sessions are open) are in the
// service, because "today" must come from the server.

import { z } from "zod";
import { EnrolmentStatus, FeeStatus } from "@/generated/prisma/enums";
import { dateOnly } from "@/lib/dates";
import { isValidAcademicYear } from "./rules";

const STATUSES = Object.values(EnrolmentStatus) as [EnrolmentStatus, ...EnrolmentStatus[]];

const calendarDate = z
  .string()
  .min(1, { error: "Enter the date of birth.", abort: true })
  .refine(
    (value) => {
      try {
        dateOnly(value);
        return true;
      } catch {
        return false;
      }
    },
    { error: "Enter a real date." },
  );

/** Fields staff can correct after enrolment. */
export const studentDetailsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, { error: "Enter the student's full name." })
    .max(200, { error: "Keep the name under 200 characters." }),
  // Stored lowercased: uniqueness and sign-in are case-insensitive.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ error: "Enter a valid email address, like name@example.com." })),
  dateOfBirth: calendarDate,
});

export const enrolSchema = studentDetailsSchema.extend({
  programmeId: z.string().min(1, { error: "Choose a programme." }),
  feeStatus: z.enum(Object.values(FeeStatus) as [FeeStatus, ...FeeStatus[]], {
    error: "Choose Home or International.",
  }),
  academicYear: z.string().refine(isValidAcademicYear, { error: "Choose a session." }),
});

export type EnrolInput = z.infer<typeof enrolSchema>;
export type StudentDetailsInput = z.infer<typeof studentDetailsSchema>;

export const statusChangeSchema = z.object({
  to: z.enum(STATUSES, { error: "Choose the new status." }),
  reason: z.string().trim().max(500, { error: "Keep the reason under 500 characters." }).optional(),
  /** The status the member of staff saw. If it changed meanwhile, the change is refused. */
  expectedFrom: z.enum(STATUSES),
});

export type StatusChangeInput = z.infer<typeof statusChangeSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || undefined)
    .optional()
    .catch(undefined);

/**
 * Search and filters from the URL (?q=ali&status=ENROLLED&page=2). Anything invalid
 * is ignored rather than shown as an error: a bad bookmark still opens the list.
 */
export const studentFiltersSchema = z.object({
  q: optionalText(100),
  programme: optionalText(50),
  status: z.enum(STATUSES).optional().catch(undefined),
  year: z.string().refine(isValidAcademicYear).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});

export type StudentFilters = z.infer<typeof studentFiltersSchema>;
