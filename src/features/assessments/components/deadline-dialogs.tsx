"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

const UK_TIME =
  "UK time, whatever your computer’s time zone. Later than now and than the current deadline.";

/** Moves a published assessment's deadline later. `current` is UK wall-clock time. */
export function MoveDeadlineDialog({ id, current }: { id: string; current: string }) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background">
          Move deadline
        </Button>
      }
      title="Move the deadline later"
      description="Every student gets the new deadline. Work already handed in keeps its on-time or late flag. Students see that the deadline moved."
      submitLabel="Move deadline"
      method="POST"
      url={`/api/assessments/${id}/deadline`}
    >
      {(errorsFor) => (
        <FormField
          name="deadline"
          label="New deadline"
          hint={UK_TIME}
          errors={errorsFor("deadline")}
        >
          {(control) => (
            <Input {...control} type="datetime-local" defaultValue={current} required />
          )}
        </FormField>
      )}
    </FormDialog>
  );
}

type Student = { id: string; fullName: string; studentNumber: string };

/** Gives one student a later deadline, or moves the one they have. */
export function GrantExtensionDialog({ id, students }: { id: string; students: Student[] }) {
  return (
    <FormDialog
      trigger={<Button variant="outline">Grant extension</Button>}
      title="Grant an extension"
      description="Work this student hands in before their new deadline isn’t late, and they can replace it until then. Anything already handed in keeps its flag."
      submitLabel="Grant extension"
      method="POST"
      url={`/api/assessments/${id}/extensions`}
    >
      {(errorsFor) => (
        <>
          <FormField name="studentId" label="Student" errors={errorsFor("studentId")}>
            {(control) => (
              <NativeSelect {...control} defaultValue="" required>
                <option value="">Choose a student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.studentNumber})
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField
            name="deadline"
            label="New deadline"
            hint={UK_TIME}
            errors={errorsFor("deadline")}
          >
            {(control) => <Input {...control} type="datetime-local" required />}
          </FormField>
          <FormField
            name="reason"
            label="Reason (optional)"
            hint="Staff only. The student never sees it."
            errors={errorsFor("reason")}
          >
            {(control) => <Textarea {...control} maxLength={500} rows={3} />}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
