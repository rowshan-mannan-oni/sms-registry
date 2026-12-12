// How marks and results are shown: labels and badge colours.

import type { BadgeTone } from "@/components/shared/status-badge";
import type { MarkAction, WithholdReason } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/format";
import type { Classification, MarkStage } from "./rules";

export const MARK_STAGE: Record<MarkStage, { label: string; tone: BadgeTone }> = {
  AWAITING_SIGN_OFF: { label: "Awaiting sign-off", tone: "neutral" },
  SIGNED_OFF: { label: "Signed off", tone: "strong" },
  PUBLISHED: { label: "Published", tone: "positive" },
  WITHHELD: { label: "Withheld", tone: "alert" },
};

export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  DISTINCTION: "Distinction",
  MERIT: "Merit",
  PASS: "Pass",
  FAIL: "Fail",
};

export const WITHHOLD_REASON: Record<WithholdReason, string> = {
  OUTSTANDING_FEES: "Outstanding fees",
  ACADEMIC_MISCONDUCT: "Academic misconduct investigation",
  PENDING_MITIGATING_CIRCUMSTANCES: "Mitigating circumstances pending",
  OTHER: "Other",
};

type MarkEventView = {
  action: MarkAction;
  fromScore: number | null;
  toScore: number | null;
  withheldReason: WithholdReason | null;
  withheldNote: string | null;
  boardDate: Date | null;
};

/** One line of a mark's history for staff, e.g. "Changed 41 → 39". */
export function describeMarkEvent(e: MarkEventView): string {
  switch (e.action) {
    case "ENTERED":
      return `Entered ${e.toScore}`;
    case "CHANGED":
      return `Changed ${e.fromScore} → ${e.toScore}`;
    case "CLEARED":
      return `Cleared (was ${e.fromScore})`;
    case "SIGNED_OFF":
      return `Signed off, exam board ${formatDate(e.boardDate!)}`;
    case "PUBLISHED":
      return "Published";
    case "WITHHELD":
      return `Withheld: ${WITHHOLD_REASON[e.withheldReason!]}${e.withheldNote ? `, “${e.withheldNote}”` : ""}`;
    case "LIFTED":
      return "Withhold lifted";
  }
}
