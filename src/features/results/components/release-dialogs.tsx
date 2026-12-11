"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { WITHHOLD_REASON } from "../display";

const plural = (n: number, word = "result") => (n === 1 ? `1 ${word}` : `${n} ${word}s`);

/** The academic releases an assessment's unreleased marks. */
export function PublishMarksDialog({
  assessmentId,
  count,
  seenAt,
}: {
  assessmentId: string;
  count: number;
  /** When the page was rendered: a mark changed after this is refused (409). */
  seenAt: string;
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Publish {plural(count, "mark")}
        </Button>
      }
      title={`Publish ${plural(count, "mark")}?`}
      description="Students see their mark straight away, unless their fees are overdue or the Registry has withheld it. Changing a published mark hides it again until you republish."
      submitLabel="Publish marks"
      method="POST"
      url={`/api/assessments/${assessmentId}/marks/publish`}
    >
      {() => <input type="hidden" name="seenAt" value={seenAt} />}
    </FormDialog>
  );
}

type StudentProps = {
  studentId: string;
  name: string;
  /** How many marks this decision would change. */
  count: number;
  /** When the page was rendered: a mark changed after this is refused (409). */
  seenAt: string;
};

export function LiftWithholdDialog({ studentId, name, count, seenAt }: StudentProps) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Lift withhold
        </Button>
      }
      title={`Lift the withhold on ${name}’s results?`}
      description={`${plural(count)}: those the academic had published are shown to the student again (unless fees are overdue); the rest go back to not released.`}
      submitLabel="Lift withhold"
      method="POST"
      url={`/api/students/${studentId}/results`}
    >
      {() => (
        <>
          <input type="hidden" name="decision" value="LIFT" />
          <input type="hidden" name="seenAt" value={seenAt} />
        </>
      )}
    </FormDialog>
  );
}

export function WithholdResultsDialog({ studentId, name, count, seenAt }: StudentProps) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Withhold results
        </Button>
      }
      title={`Withhold ${name}’s results?`}
      description={`${plural(count)}, published or not, will be hidden until you lift the withhold. The student sees “Results withheld: contact the Registry”, not the reason.`}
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
            hint="Overdue fees hide results automatically, so they aren't a reason here."
            errors={errorsFor("reason")}
          >
            {(control) => (
              <NativeSelect {...control} defaultValue="" required>
                <option value="">Choose a reason</option>
                {Object.entries(WITHHOLD_REASON)
                  .filter(([value]) => value !== "OUTSTANDING_FEES")
                  .map(([value, label]) => (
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

/** Turns the fee hold off for one student (shows their results), or back on. */
export function FeeHoldWaiverDialog({
  studentId,
  name,
  waived,
}: {
  studentId: string;
  name: string;
  waived: boolean;
}) {
  const label = waived ? "Hide results while overdue" : "Show results anyway";
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          {label}
        </Button>
      }
      title={
        waived ? `Hide ${name}’s results again?` : `Show ${name}’s results despite overdue fees?`
      }
      description={
        waived
          ? "While their fees are overdue, their published results are hidden and they’re asked to contact the Registry."
          : "Their published results are shown straight away, even while fees are overdue, until you turn this off. Withheld results stay hidden."
      }
      submitLabel={label}
      method="POST"
      url={`/api/students/${studentId}/fee-hold`}
    >
      {() => <input type="hidden" name="waived" value={String(!waived)} />}
    </FormDialog>
  );
}
