"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";

export function PublishDialog({
  id,
  title,
  programme,
}: {
  id: string;
  title: string;
  programme: string;
}) {
  return (
    <FormDialog
      trigger={<Button>Publish</Button>}
      title={`Publish ${title}?`}
      description={`Students on ${programme} will see the brief and can hand in work. You can still edit the instructions and files, but not the module or deadline.`}
      submitLabel="Publish"
      method="POST"
      url={`/api/assessments/${id}/publish`}
    >
      {() => null}
    </FormDialog>
  );
}
