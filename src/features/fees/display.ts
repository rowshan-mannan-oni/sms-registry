// How fee data is shown: labels and the account's one-line status.

import type { BadgeTone } from "@/components/shared/status-badge";
import type { FeeChargeType, PaymentMethod } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import type { AccountSummary } from "./rules";

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  STUDENT_LOAN: "Student loan",
  SPONSOR: "Sponsor",
  CASH: "Cash",
  OTHER: "Other",
};

export const CHARGE_TYPE_LABEL: Record<FeeChargeType, string> = {
  TUITION: "Tuition",
  ADJUSTMENT: "Adjustment",
  OTHER: "Charge",
};

/** Overdue beats owed beats credit: the badge says what needs doing first. */
export function accountStatus(summary: AccountSummary): { label: string; tone: BadgeTone } {
  if (summary.isOverdue) return { label: "Overdue", tone: "alert" };
  if (summary.outstandingPence > 0) return { label: "Owed, not yet due", tone: "warning" };
  if (summary.creditPence > 0)
    return { label: `In credit ${formatMoney(summary.creditPence)}`, tone: "positive" };
  return { label: "Paid in full", tone: "positive" };
}
