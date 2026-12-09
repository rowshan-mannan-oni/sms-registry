import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateTime } from "@/lib/format";
import { ENROLMENT_STATUS } from "../display";
import type { StudentRecord } from "../queries";

/** Newest first: what changed, why, who did it and when. */
export function StatusHistory({ changes }: { changes: StudentRecord["statusChanges"] }) {
  return (
    <ol className="divide-border border-border divide-y border-y">
      {changes.map((change) => {
        const to = ENROLMENT_STATUS[change.toStatus];
        return (
          <li key={change.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6">
            <div className="flex shrink-0 items-start gap-2 sm:w-56">
              <StatusBadge tone={to.tone}>{to.label}</StatusBadge>
              <span className="text-muted-ink text-[14px]">
                {change.fromStatus
                  ? `from ${ENROLMENT_STATUS[change.fromStatus].label.toLowerCase()}`
                  : "on enrolment"}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              {change.reason && <p className="break-words">{change.reason}</p>}
              <p className="text-muted-ink text-[14px]">
                {formatDateTime(change.changedAt)}
                {change.changedBy?.name && `, by ${change.changedBy.name}`}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
