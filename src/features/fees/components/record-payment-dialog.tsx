"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { PAYMENT_METHOD_LABEL } from "../display";

/** `today` (YYYY-MM-DD, UK) comes from the server, so the browser's clock doesn't matter. */
export function RecordPaymentDialog({ studentId, today }: { studentId: string; today: string }) {
  return (
    <FormDialog
      trigger={<Button>Record payment</Button>}
      title="Record payment"
      description="Money received from the student, a loan company or a sponsor."
      submitLabel="Record payment"
      method="POST"
      url={`/api/students/${studentId}/payments`}
    >
      {(errorsFor) => (
        <>
          <FormField
            name="amount"
            label="Amount (£)"
            hint="For example 1,250.00"
            errors={errorsFor("amount")}
          >
            {(control) => <Input {...control} inputMode="decimal" autoComplete="off" required />}
          </FormField>
          <FormField name="paidOn" label="Date received" errors={errorsFor("paidOn")}>
            {(control) => (
              <Input {...control} type="date" defaultValue={today} max={today} required />
            )}
          </FormField>
          <FormField
            name="reference"
            label="Reference"
            hint="The bank or receipt reference. Each one can be recorded once."
            errors={errorsFor("reference")}
          >
            {(control) => <Input {...control} autoComplete="off" maxLength={100} required />}
          </FormField>
          <FormField name="method" label="Method" errors={errorsFor("method")}>
            {(control) => (
              <NativeSelect {...control} defaultValue="BANK_TRANSFER" required>
                {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField name="note" label="Note (optional)" errors={errorsFor("note")}>
            {(control) => <Textarea {...control} maxLength={500} />}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
