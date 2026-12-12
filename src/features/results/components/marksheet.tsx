"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, type ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { CLASSIFICATION_LABEL, MARK_STAGE } from "../display";
import { classify, isValidScore, markStage, type MarkStatus } from "../rules";
import { PublishMarksDialog } from "./release-dialogs";

export type MarksheetRow = {
  id: string;
  fullName: string;
  studentNumber: string;
  /** Only shown when it isn't "enrolled", e.g. a withdrawn student who submitted. */
  statusNote: string | null;
  submission: { isLate: boolean } | null;
  mark: { score: number; status: MarkStatus; signedOffAt: Date | null } | null;
};

type Props = {
  assessmentId: string;
  rows: MarksheetRow[];
  editable: boolean;
  /** When the page was rendered, for publishing: a mark changed after it is refused. */
  seenAt: string;
};

const original = (row: MarksheetRow) => (row.mark ? String(row.mark.score) : "");
const asScore = (value: string) => (value.trim() === "" ? null : Number(value));

/**
 * One row per student, one mark each. The classification follows what's typed. Saving
 * sends only changed rows, all or nothing; the server reports problems per student.
 * Phones scroll the grid sideways inside its frame, with the student column pinned.
 */
export function Marksheet({ assessmentId, rows, editable, seenAt }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(() => new Map(rows.map((r) => [r.id, original(r)])));
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const valueOf = (row: MarksheetRow) => values.get(row.id) ?? original(row);
  const changed = rows.filter((r) => valueOf(r).trim() !== original(r));
  const stages = rows.map((r) => r.mark && markStage(r.mark));
  const publishable = stages.filter((s) => s === "SIGNED_OFF").length;
  const awaitingSignOff = stages.filter((s) => s === "AWAITING_SIGN_OFF").length;
  // Checked here only to show it next to the cell before saving; the server decides.
  const localError = (row: MarksheetRow) => {
    const score = asScore(valueOf(row));
    return score === null || isValidScore(score) ? null : "Enter a whole number from 0 to 100.";
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (changed.some(localError)) return;
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await apiRequest<{ saved: number; backToDraft: number }>(
      "POST",
      `/api/assessments/${assessmentId}/marks`,
      { marks: changed.map((r) => ({ studentId: r.id, score: asScore(valueOf(r)) })) },
    );
    setPending(false);
    if (!result.ok) return setError(result.error);
    const { saved, backToDraft } = result.data;
    setNotice(
      `Saved ${saved === 1 ? "1 mark" : `${saved} marks`}.` +
        (backToDraft > 0
          ? ` ${backToDraft === 1 ? "1 published mark is" : `${backToDraft} published marks are`} hidden from students again until you publish.`
          : ""),
    );
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <div className="border-border overflow-x-auto border-y">
        <table className="w-full min-w-[640px] border-collapse text-[14px]">
          <thead className="bg-shelf text-left">
            <tr className="border-border border-b">
              <th scope="col" className="bg-shelf sticky left-0 px-3 py-2 font-semibold">
                Student
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Submission
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Mark (0–100)
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Classification
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const value = valueOf(row);
              const score = asScore(value);
              const rowError = error?.fields?.[row.id]?.join(" ") ?? localError(row);
              const dirty = value.trim() !== original(row);
              const inputId = `mark-${row.id}`;
              return (
                <tr key={row.id} className={cn("border-border border-b", dirty && "bg-hover")}>
                  <th
                    scope="row"
                    className={cn(
                      "bg-background sticky left-0 px-3 py-2 text-left font-normal",
                      dirty && "bg-hover",
                    )}
                  >
                    <label htmlFor={inputId} className="block font-semibold">
                      {row.fullName}
                    </label>
                    <span className="text-muted-ink tabular-nums">
                      {row.studentNumber}
                      {row.statusNote && `, ${row.statusNote}`}
                    </span>
                  </th>
                  <td className="px-3 py-2">
                    {row.submission ? (
                      row.submission.isLate ? (
                        <StatusBadge tone="warning">Late</StatusBadge>
                      ) : (
                        <span>On time</span>
                      )
                    ) : (
                      <span className="text-muted-ink">No submission</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {editable && row.mark?.status !== "WITHHELD" ? (
                      <>
                        <Input
                          id={inputId}
                          inputMode="numeric"
                          autoComplete="off"
                          value={value}
                          onChange={(e) =>
                            setValues((prev) => new Map(prev).set(row.id, e.target.value))
                          }
                          aria-invalid={rowError ? true : undefined}
                          aria-describedby={rowError ? `${inputId}-error` : undefined}
                          className="w-20 tabular-nums"
                        />
                        {rowError && (
                          <p id={`${inputId}-error`} className="text-red-ink mt-1 max-w-56">
                            {rowError}
                          </p>
                        )}
                      </>
                    ) : (
                      <span className="tabular-nums">{value || "–"}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {score !== null && isValidScore(score)
                      ? CLASSIFICATION_LABEL[classify(score)]
                      : ""}
                  </td>
                  <td className="px-3 py-2">
                    {dirty ? (
                      <span className="text-muted-ink">Unsaved</span>
                    ) : (
                      row.mark && (
                        <StatusBadge tone={MARK_STAGE[markStage(row.mark)].tone}>
                          {MARK_STAGE[markStage(row.mark)].label}
                        </StatusBadge>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editable && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || changed.length === 0}>
            {pending
              ? "Saving…"
              : changed.length > 0
                ? `Save ${changed.length === 1 ? "1 mark" : `${changed.length} marks`}`
                : "Save marks"}
          </Button>
          {changed.length === 0 && publishable > 0 && (
            <PublishMarksDialog assessmentId={assessmentId} count={publishable} seenAt={seenAt} />
          )}
          <p className="text-muted-ink text-[14px]">
            Saved marks go to the exam board: once the Registry records its sign-off, you can
            publish them. Changing a mark needs a new sign-off. Withheld marks are locked until the
            Registry lifts the withhold.
            {awaitingSignOff > 0 &&
              ` ${awaitingSignOff === 1 ? "1 mark is" : `${awaitingSignOff} marks are`} awaiting sign-off.`}
          </p>
        </div>
      )}
      {error && !error.fields && (
        <p role="alert" className="text-red-ink">
          {error.message}
        </p>
      )}
      {error?.fields && (
        <p role="alert" className="text-red-ink">
          Nothing was saved. Fix the marks shown in red.
        </p>
      )}
      {notice && (
        <p role="status" className="text-ledger font-semibold">
          {notice}
        </p>
      )}
    </form>
  );
}
