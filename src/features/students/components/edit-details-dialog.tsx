"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  studentId: string;
  /** dateOfBirth as YYYY-MM-DD. */
  details: { fullName: string; email: string; dateOfBirth: string };
};

/** Corrects mistakes in the record. Programme and fee status changes are out of scope. */
export function EditDetailsDialog({ studentId, details }: Props) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Edit details
        </Button>
      }
      title="Edit details"
      description="Changing the email also changes the student’s sign-in."
      submitLabel="Save changes"
      method="PATCH"
      url={`/api/students/${studentId}`}
    >
      {(errorsFor) => (
        <>
          <FormField name="fullName" label="Full name" errors={errorsFor("fullName")}>
            {(control) => <Input {...control} defaultValue={details.fullName} required />}
          </FormField>
          <FormField name="email" label="Email" errors={errorsFor("email")}>
            {(control) => <Input {...control} type="email" defaultValue={details.email} required />}
          </FormField>
          <FormField name="dateOfBirth" label="Date of birth" errors={errorsFor("dateOfBirth")}>
            {(control) => (
              <Input {...control} type="date" defaultValue={details.dateOfBirth} required />
            )}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
