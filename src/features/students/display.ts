// How student data is shown: labels and badge colours. Kept apart from the rules.

import type { BadgeTone } from "@/components/shared/status-badge";
import type { EnrolmentStatus, FeeStatus } from "@/generated/prisma/enums";

export const ENROLMENT_STATUS: Record<EnrolmentStatus, { label: string; tone: BadgeTone }> = {
  ENROLLED: { label: "Enrolled", tone: "positive" },
  DEFERRED: { label: "Deferred", tone: "warning" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
  COMPLETED: { label: "Completed", tone: "strong" },
};

export const FEE_STATUS_LABEL: Record<FeeStatus, string> = {
  HOME: "Home",
  INTERNATIONAL: "International",
};
