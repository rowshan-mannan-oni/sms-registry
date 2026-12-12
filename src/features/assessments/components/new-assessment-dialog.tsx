"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

type Module = { id: string; code: string; title: string; programme: { code: string } };

export function NewAssessmentDialog({
  modules,
  moduleId = "",
}: {
  modules: Module[];
  /** Chosen already, e.g. on a module's page. */
  moduleId?: string;
}) {
  return (
    <FormDialog
      trigger={<Button>New assessment</Button>}
      title="New assessment"
      description="It starts as a draft: write the brief and add files, then publish it to the module’s students."
      submitLabel="Create draft"
      method="POST"
      url="/api/assessments"
      redirectTo={(data: { id: string }) => `/staff/assessments/${data.id}/edit`}
    >
      {(errorsFor) => (
        <>
          <FormField name="title" label="Title" errors={errorsFor("title")}>
            {(control) => <Input {...control} maxLength={200} required />}
          </FormField>
          <FormField name="moduleId" label="Module" errors={errorsFor("moduleId")}>
            {(control) => (
              <NativeSelect {...control} defaultValue={moduleId} required>
                <option value="">Choose a module</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} {m.title} ({m.programme.code})
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField
            name="deadline"
            label="Deadline"
            hint="UK time, whatever your computer’s time zone."
            errors={errorsFor("deadline")}
          >
            {(control) => <Input {...control} type="datetime-local" required />}
          </FormField>
          <FormField
            name="weight"
            label="Weight (%)"
            hint="How much of the module mark it counts for. A module’s weights add up to 100%. Leave it empty if it isn’t decided yet."
            errors={errorsFor("weight")}
          >
            {(control) => (
              <Input {...control} type="number" inputMode="numeric" min={1} max={100} step={1} />
            )}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
