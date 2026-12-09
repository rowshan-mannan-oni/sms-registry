"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Props = { paymentId: string; summary: string };

export function VoidPaymentDialog({ paymentId, summary }: Props) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" aria-label={`Void payment ${summary}`}>
          Void
        </Button>
      }
      title="Void payment"
      description={
        <>
          {summary}. The payment stays on the account, marked as voided, and stops counting towards
          the balance. Its reference can then be used again.
        </>
      }
      submitLabel="Void payment"
      method="POST"
      url={`/api/payments/${paymentId}/void`}
    >
      {(errorsFor) => (
        <FormField name="reason" label="Reason" errors={errorsFor("reason")}>
          {(control) => (
            <Textarea
              {...control}
              maxLength={500}
              required
              placeholder="For example: card payment reversed by the bank"
            />
          )}
        </FormField>
      )}
    </FormDialog>
  );
}
