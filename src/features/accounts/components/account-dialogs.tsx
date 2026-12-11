"use client";

import { FormDialog } from "@/components/shared/form-dialog";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Shown once, straight after a create or reset. Only its hash is stored. */
function TemporaryPassword({ email, password }: { email: string; password: string }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
        <dt className="text-muted-ink">Sign-in email</dt>
        <dd className="break-all">{email}</dd>
        <dt className="text-muted-ink">Temporary password</dt>
        <dd className="text-lg font-semibold tracking-wide tabular-nums">{password}</dd>
      </dl>
      <p className="text-muted-ink">
        Give this to them now. It won’t be shown again. They must choose their own password when
        they first sign in.
      </p>
    </div>
  );
}

export function NewAcademicDialog() {
  return (
    <FormDialog
      trigger={<Button>New academic account</Button>}
      title="New academic account"
      description="Academic staff create assessments and mark work. They can’t see student records, fees or accounts."
      submitLabel="Create account"
      method="POST"
      url="/api/staff-accounts"
      result={(data: { email: string; temporaryPassword: string }) => (
        <TemporaryPassword email={data.email} password={data.temporaryPassword} />
      )}
    >
      {(errorsFor) => (
        <>
          <FormField name="name" label="Name" errors={errorsFor("name")}>
            {(control) => (
              <Input {...control} maxLength={200} placeholder="Dr Jane Smith" required />
            )}
          </FormField>
          <FormField name="email" label="Email" errors={errorsFor("email")}>
            {(control) => <Input {...control} type="email" required />}
          </FormField>
        </>
      )}
    </FormDialog>
  );
}

/** Staff accounts and students alike: a one-time password, signed out everywhere. */
export function ResetPasswordDialog({
  url,
  email,
  name,
}: {
  url: string;
  email: string;
  name: string;
}) {
  return (
    <FormDialog
      trigger={
        <Button
          variant="outline"
          className="bg-background"
          aria-label={`Reset password for ${name}`}
        >
          Reset password
        </Button>
      }
      title="Reset password"
      description={`${name} will be signed out everywhere and given a one-time password to replace at their next sign-in.`}
      submitLabel="Reset password"
      method="POST"
      url={url}
      result={(data: { temporaryPassword: string }) => (
        <TemporaryPassword email={email} password={data.temporaryPassword} />
      )}
    >
      {() => null}
    </FormDialog>
  );
}

export function AccountStatusDialog({
  id,
  name,
  active,
}: {
  id: string;
  name: string;
  active: boolean;
}) {
  const label = active ? "Deactivate" : "Reactivate";
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background" aria-label={`${label} ${name}`}>
          {label}
        </Button>
      }
      title={`${label} ${name}?`}
      description={
        active
          ? "They’re signed out at once and can’t sign in. Nothing they did is removed, and you can reactivate the account later."
          : "They can sign in again with their current password."
      }
      submitLabel={label}
      method="POST"
      url={`/api/staff-accounts/${id}/status`}
    >
      {() => <input type="hidden" name="active" value={String(!active)} />}
    </FormDialog>
  );
}

type ModuleOption = { id: string; code: string; title: string; programme: { code: string } };

/** The Registry ticks the modules an academic teaches; they see only those assessments. */
export function TutorModulesDialog({
  id,
  name,
  modules,
  assigned,
}: {
  id: string;
  name: string;
  /** Every module, to choose from. */
  modules: ModuleOption[];
  /** Ids of the modules they teach now. */
  assigned: string[];
}) {
  const programmes = Object.groupBy(modules, (m) => m.programme.code);
  return (
    <FormDialog
      trigger={
        <Button variant="outline" className="bg-background" aria-label={`Modules for ${name}`}>
          Modules
        </Button>
      }
      title={`Modules ${name} teaches`}
      description="They see and work on only these modules’ assessments: briefs, student work and marks."
      submitLabel="Save modules"
      method="POST"
      url={`/api/staff-accounts/${id}/modules`}
    >
      {(errorsFor) => (
        <>
          {Object.entries(programmes).map(([programme, options]) => (
            <fieldset key={programme} className="flex flex-col">
              <legend className="mb-1 font-semibold">{programme}</legend>
              {options!.map((m) => (
                <label key={m.id} className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    name="moduleIds"
                    value={m.id}
                    defaultChecked={assigned.includes(m.id)}
                    className="accent-ledger size-5 shrink-0"
                  />
                  <span>
                    <span className="tabular-nums">{m.code}</span> {m.title}
                  </span>
                </label>
              ))}
            </fieldset>
          ))}
          {errorsFor("moduleIds") && (
            <p role="alert" className="text-red-ink">
              {errorsFor("moduleIds")!.join(" ")}
            </p>
          )}
        </>
      )}
    </FormDialog>
  );
}
