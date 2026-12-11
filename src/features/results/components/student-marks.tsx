import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDate } from "@/lib/format";
import { CLASSIFICATION_LABEL, MARK_STATUS, WITHHOLD_REASON } from "../display";
import type { StudentMark } from "../queries";
import { classify } from "../rules";

/**
 * The Registry's view of a student's marks: score, class, status and who did what.
 * `feeHold`: published marks are hidden from the student because fees are overdue.
 */
export function StudentMarks({ marks, feeHold }: { marks: StudentMark[]; feeHold: boolean }) {
  if (marks.length === 0) return <EmptyState title="No marks yet" />;

  return (
    <ul className="divide-border border-border divide-y border-y">
      {marks.map((m) => {
        const status = MARK_STATUS[m.status];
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
                {m.status === "PUBLISHED" &&
                  `Published ${formatDate(m.publishedAt!)}${m.decidedBy?.name ? ` by ${m.decidedBy.name}` : ""}.`}
                {m.status === "WITHHELD" &&
                  `Withheld ${formatDate(m.updatedAt)}${m.decidedBy?.name ? ` by ${m.decidedBy.name}` : ""}${m.publishedAt ? "" : ", before publishing"}: ${WITHHOLD_REASON[m.withheldReason!]}${m.withheldNote ? `, “${m.withheldNote}”` : ""}.`}
              </p>
              {feeHold && m.status === "PUBLISHED" && (
                <p className="text-red-ink text-[14px]">Hidden from the student: fees overdue.</p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <p className="tabular-nums">
                <span className="text-lg font-semibold">{m.score}</span>{" "}
                <span className="text-muted-ink">{CLASSIFICATION_LABEL[classify(m.score)]}</span>
              </p>
              <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
