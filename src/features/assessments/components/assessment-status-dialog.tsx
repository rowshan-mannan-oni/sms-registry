"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import type { AssessmentStatus } from "@/generated/prisma/enums";

const ACTIONS = {
  OPEN: {
    to: "CLOSED",
    label: "Close to submissions",
    description:
      "Students won’t be able to upload or replace work. Submissions already made are kept. You can reopen it later.",
  },
  CLOSED: {
    to: "OPEN",
    label: "Reopen",
    description:
      "Students can upload again. Anyone who hasn’t submitted yet will be marked late if the deadline has passed.",
  },
} as const;

/** Close or reopen a published assessment. Drafts are published with `PublishDialog`. */
export function AssessmentStatusDialog({
  id,
  status,
}: {
  id: string;
  status: Exclude<AssessmentStatus, "DRAFT">;
}) {
  const action = ACTIONS[status];
  return (
    <FormDialog
      trigger={<Button variant={status === "OPEN" ? "default" : "outline"}>{action.label}</Button>}
      title={`${action.label}?`}
      description={action.description}
      submitLabel={action.label}
      method="POST"
      url={`/api/assessments/${id}/status`}
    >
      {() => (
        <>
          <input type="hidden" name="to" value={action.to} />
          <input type="hidden" name="expectedFrom" value={status} />
        </>
      )}
    </FormDialog>
  );
}
