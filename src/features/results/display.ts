// How marks and results are shown: labels and badge colours.

import type { BadgeTone } from "@/components/shared/status-badge";
import type { WithholdReason } from "@/generated/prisma/enums";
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
