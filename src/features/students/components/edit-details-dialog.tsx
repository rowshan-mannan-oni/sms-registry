"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiRequest, type ApiError } from "@/lib/api-client";

type Props = {
  studentId: string;
  /** dateOfBirth as YYYY-MM-DD. */
  details: { fullName: string; email: string; dateOfBirth: string };
};

/** Corrects mistakes in the record. Programme and fee status changes are out of scope. */
export function EditDetailsDialog({ studentId, details }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await apiRequest("PATCH", `/api/students/${studentId}`, form);
    setPending(false);
    if (!result.ok) return setError(result.error);
    setOpen(false);
    router.refresh();
  }

  const errorsFor = (field: string) => error?.fields?.[field];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-background">
          Edit details
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Edit details</DialogTitle>
            <DialogDescription>
              Changing the email also changes the student’s sign-in.
            </DialogDescription>
          </DialogHeader>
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
          {error && !error.fields && (
            <p role="alert" className="text-red-ink">
              {error.message}
            </p>
          )}
          <DialogFooter className="-mx-5 -mb-5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
