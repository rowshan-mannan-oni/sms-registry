"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FeeStatus } from "@/generated/prisma/enums";
import { apiRequest, type ApiError } from "@/lib/api-client";
import { formatDate, formatMoney } from "@/lib/format";
import { FEE_STATUS_LABEL } from "../display";

type Programme = {
  id: string;
  name: string;
  homeFeePence: number;
  internationalFeePence: number;
};

type Enrolled = {
  id: string;
  studentNumber: string;
  fullName: string;
  email: string;
  temporaryPassword: string;
  tuition: { amountPence: number; dueDate: string };
};

type Props = { programmes: Programme[]; sessions: [string, string] };

export function EnrolForm({ programmes, sessions }: Props) {
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  const [enrolled, setEnrolled] = useState<Enrolled | null>(null);
  // Only to preview the tuition fee; the server works out the real charge.
  const [programmeId, setProgrammeId] = useState("");
  const [feeStatus, setFeeStatus] = useState<FeeStatus | "">("");
  const formRef = useRef<HTMLFormElement>(null);

  // After a failed submit, put the cursor on the first field that needs fixing.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid] input')
      ?.focus();
  }, [error]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const result = await apiRequest<Enrolled>("POST", "/api/students", form);
    setPending(false);
    if (result.ok) setEnrolled(result.data);
    else setError(result.error);
  }

  if (enrolled) return <EnrolledPanel enrolled={enrolled} onAnother={() => setEnrolled(null)} />;

  const programme = programmes.find((p) => p.id === programmeId);
  const fee =
    programme && feeStatus
      ? feeStatus === "HOME"
        ? programme.homeFeePence
        : programme.internationalFeePence
      : null;
  const errorsFor = (field: string) => error?.fields?.[field];

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex max-w-xl flex-col gap-5">
      {error && !error.fields && (
        <p role="alert" className="border-red-ink text-red-ink rounded-lg border px-4 py-3">
          {error.message}
        </p>
      )}
      {error?.code === "VALIDATION_FAILED" && (
        <p role="alert" className="text-red-ink">
          {error.message}
        </p>
      )}

      <FormField name="fullName" label="Full name" errors={errorsFor("fullName")}>
        {(control) => <Input {...control} autoComplete="off" required />}
      </FormField>
      <FormField
        name="email"
        label="Email"
        errors={errorsFor("email")}
        hint="This is also the student’s sign-in."
      >
        {(control) => <Input {...control} type="email" autoComplete="off" required />}
      </FormField>
      <FormField name="dateOfBirth" label="Date of birth" errors={errorsFor("dateOfBirth")}>
        {(control) => <Input {...control} type="date" required className="sm:max-w-xs" />}
      </FormField>
      <FormField name="programmeId" label="Programme" errors={errorsFor("programmeId")}>
        {(control) => (
          <NativeSelect
            {...control}
            required
            value={programmeId}
            onChange={(e) => setProgrammeId(e.target.value)}
          >
            <option value="">Choose a programme</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <fieldset
        className="flex flex-col gap-2"
        data-invalid={errorsFor("feeStatus") ? true : undefined}
        aria-describedby={errorsFor("feeStatus") ? "fee-status-error" : undefined}
      >
        <legend className="mb-2 text-[15px] font-semibold">Fee status</legend>
        <div className="flex gap-6">
          {(["HOME", "INTERNATIONAL"] as const).map((value) => (
            <label key={value} className="flex items-center gap-2 max-sm:h-11">
              <input
                type="radio"
                name="feeStatus"
                value={value}
                checked={feeStatus === value}
                onChange={() => setFeeStatus(value)}
                className="accent-ledger size-4"
              />
              {FEE_STATUS_LABEL[value]}
            </label>
          ))}
        </div>
        {errorsFor("feeStatus") && (
          <p id="fee-status-error" className="text-red-ink text-[14px]">
            {errorsFor("feeStatus")!.join(" ")}
          </p>
        )}
      </fieldset>

      <FormField
        name="academicYear"
        label="Session"
        errors={errorsFor("academicYear")}
        hint="The current session, or next year’s for a September start."
      >
        {(control) => (
          <NativeSelect {...control} defaultValue={sessions[0]} className="sm:max-w-xs">
            {sessions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <p className="text-muted-ink">
        {fee === null
          ? "Choose a programme and fee status to see the tuition fee."
          : `Tuition fee charged on enrolment: ${formatMoney(fee)}.`}
      </p>

      <div className="flex gap-3 max-sm:flex-col-reverse">
        <Link href="/staff/students" className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
        <Button type="submit" disabled={pending} className="max-sm:w-full">
          {pending ? "Enrolling…" : "Enrol student"}
        </Button>
      </div>
    </form>
  );
}

/** Shown once, straight after enrolment: the only time the temporary password is visible. */
function EnrolledPanel({ enrolled, onAnother }: { enrolled: Enrolled; onAnother: () => void }) {
  return (
    <section
      role="status"
      className="border-ledger flex max-w-xl flex-col gap-4 rounded-xl border p-5 sm:p-6"
    >
      <h2 className="text-lg font-semibold">Student enrolled</h2>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted-ink">Student number</dt>
        <dd className="font-semibold tabular-nums">{enrolled.studentNumber}</dd>
        <dt className="text-muted-ink">Name</dt>
        <dd>{enrolled.fullName}</dd>
        <dt className="text-muted-ink">Tuition</dt>
        <dd>
          {formatMoney(enrolled.tuition.amountPence)}, due{" "}
          {formatDate(new Date(enrolled.tuition.dueDate))}
        </dd>
        <dt className="text-muted-ink">Sign-in</dt>
        <dd className="break-all">{enrolled.email}</dd>
        <dt className="text-muted-ink">Temporary password</dt>
        <dd className="text-lg font-semibold tracking-wide tabular-nums">
          {enrolled.temporaryPassword}
        </dd>
      </dl>
      <p className="text-muted-ink">
        Give the student this password now. It won’t be shown again; it can only be replaced.
      </p>
      <div className="flex gap-3 max-sm:flex-col">
        <Link href={`/staff/students/${enrolled.id}`} className={buttonVariants()}>
          Open the record
        </Link>
        <Button variant="outline" onClick={onAnother}>
          Enrol another student
        </Button>
      </div>
    </section>
  );
}
