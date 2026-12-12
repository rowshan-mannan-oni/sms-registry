"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

type Programme = { id: string; code: string; name: string };

export function NewModuleDialog({ programmes }: { programmes: Programme[] }) {
  return (
    <FormDialog
      trigger={<Button>New module</Button>}
      title="New module"
      description="Add a module to a programme. Then assign its tutors on the Accounts page, so they can create its assessments."
      submitLabel="Add module"
      method="POST"
      url="/api/modules"
    >
      {(errorsFor) => (
        <>
          <FormField
            name="code"
            label="Code"
            hint="2–4 letters then 4 digits, e.g. CS4003."
            errors={errorsFor("code")}
          >
            {(control) => <Input {...control} maxLength={8} autoCapitalize="characters" required />}
          </FormField>
          <FormField name="title" label="Title" errors={errorsFor("title")}>
            {(control) => <Input {...control} maxLength={200} required />}
          </FormField>
          <FormField name="programmeId" label="Programme" errors={errorsFor("programmeId")}>
            {(control) => (
              <NativeSelect {...control} defaultValue="" required>
                <option value="">Choose a programme</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField
            name="credits"
            label="Credits"
            hint="Usually 15 or 30. Weights the module in the degree result."
            errors={errorsFor("credits")}
          >
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                step={1}
                defaultValue={15}
                required
              />
            )}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}
