"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, type ApiError } from "@/lib/api-client";
import { MAX_INSTRUCTIONS_LENGTH } from "../brief";
import { BriefToolbar } from "./brief-toolbar";

type Module = { id: string; code: string; title: string; programme: { code: string } };

type Props = {
  id: string;
  title: string;
  instructions: string;
  weight: number | null;
  /** Only while it's a draft: module and deadline are fixed once students can see it. */
  draft: { moduleId: string; deadline: string; modules: Module[] } | null;
};

/** Title, weight and instructions, plus module and deadline for a draft. Saved together. */
export function BriefEditor({ id, title, instructions, weight, draft }: Props) {
  const router = useRouter();
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  const errorsFor = (field: string) => error?.fields?.[field];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await apiRequest("PATCH", `/api/assessments/${id}`, form);
    setPending(false);
    if (!result.ok) return setError(result.error);
    router.push(`/staff/assessments/${id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormField name="title" label="Title" errors={errorsFor("title")}>
        {(control) => <Input {...control} defaultValue={title} maxLength={200} required />}
      </FormField>

      {draft && (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField name="moduleId" label="Module" errors={errorsFor("moduleId")}>
            {(control) => (
              <NativeSelect {...control} defaultValue={draft.moduleId} required>
                {draft.modules.map((m) => (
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
            hint="UK time. Fixed once you publish."
            errors={errorsFor("deadline")}
          >
            {(control) => (
              <Input {...control} type="datetime-local" defaultValue={draft.deadline} required />
            )}
          </FormField>
        </div>
      )}

      <FormField
        name="weight"
        label="Weight (%)"
        hint="How much of the module mark it counts for. A module’s weights add up to 100%."
        errors={errorsFor("weight")}
      >
        {(control) => (
          <Input
            {...control}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            defaultValue={weight ?? ""}
          />
        )}
      </FormField>

      <FormField
        name="instructions"
        label="Instructions"
        hint="Select text and use the buttons, or type the marks: **bold**, *italic*, “## ” for a heading, “- ” or “1. ” for a list. Leave a blank line between paragraphs. Links work as typed."
        errors={errorsFor("instructions")}
      >
        {(control) => (
          <>
            <BriefToolbar textareaId={control.id} />
            <Textarea
              {...control}
              defaultValue={instructions}
              maxLength={MAX_INSTRUCTIONS_LENGTH}
              rows={16}
              className="min-h-80 text-base leading-[1.6] md:text-base"
            />
          </>
        )}
      </FormField>

      {error && !error.fields && (
        <p role="alert" className="text-red-ink">
          {error.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save brief"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(`/staff/assessments/${id}`)}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
