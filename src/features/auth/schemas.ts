import { z } from "zod";

// Only shape and size are checked: a wrongly formatted email simply won't match an
// account, and the error stays the same generic message either way.
export const MIN_PASSWORD_LENGTH = 10;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "Enter your current password." }).max(256),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, { error: `Use at least ${MIN_PASSWORD_LENGTH} characters.` })
      .max(256, { error: "Keep it under 256 characters." }),
    confirmPassword: z.string(),
  })
  .refine((v) => v.confirmPassword === v.newPassword, {
    error: "The two new passwords don't match.",
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    error: "Choose a password different from your current one.",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Name and email for a new staff account. */
export const staffAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Enter the person's name." })
    .max(200, { error: "Keep the name under 200 characters." }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ error: "Enter a valid email address, like name@example.com." })),
});

export type StaffAccountInput = z.infer<typeof staffAccountSchema>;

// From JSON a boolean, from a form "true"/"false". Never coerce: Boolean("false") is true.
export const accountStatusSchema = z.object({ active: z.union([z.boolean(), z.stringbool()]) });

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  // The upper limit stops a huge input from tying up the (deliberately slow) hash.
  password: z.string().min(1).max(256),
});

/**
 * The modules an academic teaches: the full new set. From a form, unticked boxes send
 * nothing and one ticked box sends a plain string.
 */
export const tutorModulesSchema = z.object({
  moduleIds: z
    .union([z.array(z.string().min(1)), z.string().min(1)])
    .optional()
    .transform((ids) => [...new Set(ids === undefined ? [] : [ids].flat())])
    .refine((ids) => ids.length <= 200, { error: "Choose at most 200 modules." }),
});
