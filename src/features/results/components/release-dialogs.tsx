"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { WITHHOLD_REASON } from "../display";

type Props = {
  studentId: string;
  name: string;
  /** How many marks this decision would change. */
  count: number;
  /** "£13,500.00" when the student has overdue fees, otherwise null. */
  overdue: string | null;
  /** When the page was rendered: a mark changed after this is refused (409). */
  seenAt: string;
};

const plural = (n: number) => (n === 1 ? "1 result" : `${n} results`);

export function PublishResultsDialog({ studentId, name, count, overdue, seenAt }: Props) {
  return (
    <FormDialog
      trigger={<Button>Publish results</Button>}
      title={`Publish ${name}’s results?`}
      description={`${plural(count)} will be visible to the student straight away, including any that were withheld.`}
      submitLabel="Publish results"
      method="POST"
      url={`/api/students/${studentId}/results`}
    >
      {() => (
        <>
          <input type="hidden" name="decision" value="PUBLISHED" />
          <input type="hidden" name="seenAt" value={seenAt} />
          {overdue && (
            <p className="text-red-ink font-semibold">
              {name} has {overdue} in overdue fees. Results are usually withheld until fees are
              paid.
            </p>
          )}
        </>
      )}
    </FormDialog>
  );
}

export function WithholdResultsDialog({ studentId, name, count, overdue, seenAt }: Props) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Withhold results
        </Button>
      }
      title={`Withhold ${name}’s results?`}
      description={`${plural(count)}, including any already published, will be hidden. The student sees “Results withheld: contact the Registry”, not the reason.`}
      submitLabel="Withhold results"
      method="POST"
      url={`/api/students/${studentId}/results`}
    >
      {(errorsFor) => (
        <>
          <input type="hidden" name="decision" value="WITHHELD" />
          <input type="hidden" name="seenAt" value={seenAt} />
          <FormField
            name="reason"
            label="Reason"
            hint={overdue ? `Pre-selected: ${overdue} of fees are overdue.` : undefined}
            errors={errorsFor("reason")}
          >
            {(control) => (
              <NativeSelect {...control} defaultValue={overdue ? "OUTSTANDING_FEES" : ""} required>
                <option value="">Choose a reason</option>
                {Object.entries(WITHHOLD_REASON).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField
            name="note"
            label="Note for staff (optional, required for Other)"
            errors={errorsFor("note")}
          >
            {(control) => <Textarea {...control} maxLength={500} rows={3} />}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
