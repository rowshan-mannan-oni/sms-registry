// Input shapes for fees, shared by the forms (browser) and the API (server).
// "Not in the future" needs the server's today, so that check is in the service.

import { z } from "zod";
import { PaymentMethod } from "@/generated/prisma/enums";
import { MAX_AMOUNT_PENCE } from "@/lib/config";
import { formatMoney, parsePounds } from "@/lib/format";
import { calendarDate } from "@/lib/schemas";

/** Typed in pounds ("1,250.00"), stored as whole pence. Always positive. */
const amountPence = z
  .string({ error: "Enter the amount in pounds, like 1,250.00." })
  .min(1, { error: "Enter the amount.", abort: true })
  .transform((value, ctx) => {
    const pence = parsePounds(value);
    const error =
      pence === null
        ? "Enter the amount in pounds, like 1,250.00 (at most 2 decimal places)."
        : pence === 0
          ? "The amount must be more than £0.00."
          : pence > MAX_AMOUNT_PENCE
            ? `The amount can't be more than ${formatMoney(MAX_AMOUNT_PENCE)}. Check for a typo.`
            : null;
    if (error) {
      ctx.addIssue({ code: "custom", message: error });
      return z.NEVER;
    }
    return pence!;
  });

const optionalNote = z
  .string()
  .trim()
  .max(500, { error: "Keep the note under 500 characters." })
  .transform((value) => value || undefined)
  .optional();

export const paymentSchema = z.object({
  amount: amountPence,
  paidOn: calendarDate("Enter the date the money was received."),
  // Uppercased, so "inv-1" and "INV-1" count as the same receipt.
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, { error: "Enter the bank or receipt reference." })
    .max(100, { error: "Keep the reference under 100 characters." }),
  method: z.enum(Object.values(PaymentMethod) as [PaymentMethod, ...PaymentMethod[]], {
    error: "Choose how it was paid.",
  }),
  note: optionalNote,
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export const voidPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: "Say why the payment is being voided." })
    .max(500, { error: "Keep the reason under 500 characters." }),
});

const description = z
  .string()
  .trim()
  .min(1, { error: "Describe the charge, e.g. “Library fine” or “Hardship bursary”." })
  .max(200, { error: "Keep the description under 200 characters." });

/** CHARGE: the student owes more, from a due date. CREDIT: a discount, scholarship or waiver. */
export const chargeSchema = z.discriminatedUnion(
  "kind",
  [
    z.object({
      kind: z.literal("CHARGE"),
      description,
      amount: amountPence,
      dueDate: calendarDate("Enter the due date."),
    }),
    z.object({ kind: z.literal("CREDIT"), description, amount: amountPence }),
  ],
  { error: "Choose a charge or a credit." },
);

export type ChargeInput = z.infer<typeof chargeSchema>;
