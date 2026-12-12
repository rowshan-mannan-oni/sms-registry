import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate } from "@/lib/format";
import { CLASSIFICATION_LABEL, MARK_STAGE, WITHHOLD_REASON } from "../display";
import type { StudentMark } from "../queries";
import { classify, markStage } from "../rules";
import { MarkHistory } from "./mark-history";
import { LiftWithholdDialog, WithholdResultsDialog } from "./release-dialogs";

type Props = {
  marks: StudentMark[];
  /** Published marks are hidden from the student because fees are overdue. */
  feeHold: boolean;
  student: { id: string; fullName: string };
  /** When the page was rendered, for withholding or lifting one mark. */
  seenAt: string;
};

/**
 * The Registry's view of a student's marks: score, class, stage and who did what, with
 * withhold or lift for each mark.
 */
export function StudentMarks({ marks, feeHold, student, seenAt }: Props) {
  if (marks.length === 0) return <EmptyState title="No marks yet" />;

  return (
    <ul className="divide-border border-border divide-y border-y">
      {marks.map((m) => {
        const status = MARK_STAGE[markStage(m)];
        const one = {
          studentId: student.id,
          name: student.fullName,
          count: 1,
          seenAt,
          mark: { id: m.id, title: m.assessment.title },
        };
        return (
          <li
            key={m.id}
            className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3"
          >
            <div className="min-w-0">
              <p className="font-semibold">{m.assessment.title}</p>
              <p className="text-muted-ink text-[14px]">
                {m.assessment.module.code} {m.assessment.module.title}
              </p>
              <p className="text-muted-ink text-[14px]">
                {m.enteredBy?.name && `Marked by ${m.enteredBy.name}. `}
                {m.boardDate &&
                  `Exam board ${formatDate(m.boardDate)}${m.signedOffBy?.name ? `, recorded by ${m.signedOffBy.name}` : ""}. `}
                {m.status === "PUBLISHED" &&
                  `Published ${formatDate(m.publishedAt!)}${m.decidedBy?.name ? ` by ${m.decidedBy.name}` : ""}.`}
                {m.status === "WITHHELD" &&
                  `Withheld ${formatDate(m.updatedAt)}${m.decidedBy?.name ? ` by ${m.decidedBy.name}` : ""}${m.publishedAt ? "" : ", before publishing"}: ${WITHHOLD_REASON[m.withheldReason!]}${m.withheldNote ? `, “${m.withheldNote}”` : ""}.`}
              </p>
              {feeHold && m.status === "PUBLISHED" && (
                <p className="text-red-ink text-[14px]">Hidden from the student: fees overdue.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="tabular-nums">
                <span className="text-lg font-semibold">{m.score}</span>{" "}
                <span className="text-muted-ink">{CLASSIFICATION_LABEL[classify(m.score)]}</span>
              </p>
              <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              {m.status === "WITHHELD" ? (
                <LiftWithholdDialog {...one} />
              ) : (
                <WithholdResultsDialog {...one} />
              )}
            </div>
            {m.history.length > 0 && (
              <details className="w-full">
                {/* 44px tall, so it's an easy tap target on a phone. */}
                <summary className="text-ledger flex min-h-11 cursor-pointer items-center text-[14px] font-semibold">
                  History ({m.history.length})
                </summary>
                <MarkHistory events={m.history} />
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
