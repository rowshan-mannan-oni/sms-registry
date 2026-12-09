"use client";

import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const KINDS = {
  CHARGE: { label: "Charge", hint: "The student owes more, e.g. a resit fee." },
  CREDIT: { label: "Credit", hint: "Reduces what they owe, e.g. a scholarship or waiver." },
} as const;

type Kind = keyof typeof KINDS;

type Props = { studentId: string; session: string; today: string };

export function AddChargeDialog({ studentId, session, today }: Props) {
  const [kind, setKind] = useState<Kind>("CHARGE");

  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Add charge or credit
        </Button>
      }
      title="Add charge or credit"
      description={`Added to the ${session} session. Charges and credits can’t be deleted; correct a mistake with another entry.`}
      submitLabel="Add to account"
      method="POST"
      url={`/api/students/${studentId}/charges`}
    >
      {(errorsFor) => (
        <>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 font-semibold">Type</legend>
            {(Object.keys(KINDS) as Kind[]).map((value) => (
              <label key={value} className="flex items-start gap-2 py-1">
                <input
                  type="radio"
                  name="kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                  className="accent-ledger mt-1 size-4"
                />
                <span>
                  <span className="font-semibold">{KINDS[value].label}</span>
                  <span className="text-muted-ink block text-[14px]">{KINDS[value].hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FormField name="description" label="Description" errors={errorsFor("description")}>
            {(control) => <Input {...control} maxLength={200} required />}
          </FormField>
          <FormField
            name="amount"
            label="Amount (£)"
            hint="For example 250.00"
            errors={errorsFor("amount")}
          >
            {(control) => <Input {...control} inputMode="decimal" autoComplete="off" required />}
          </FormField>
          {kind === "CHARGE" && (
            <FormField name="dueDate" label="Due date" errors={errorsFor("dueDate")}>
              {(control) => <Input {...control} type="date" defaultValue={today} required />}
            </FormField>
          )}
        </>
      )}
    </FormDialog>
  );
}
