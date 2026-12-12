import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ASSESSMENT_STATUS, dueWording } from "../display";
import type { AssessmentListItem } from "../queries";

/** Staff assessment rows: each opens the assessment; on-time and late counts once published. */
export function AssessmentRows({ items }: { items: AssessmentListItem[] }) {
  return (
    <ul className="divide-border border-border divide-y border-y">
      {items.map((a) => {
        const status = ASSESSMENT_STATUS[a.status];
        return (
          <li
            key={a.id}
            className={cn(
              "hover:bg-hover relative flex flex-wrap items-center gap-x-6 gap-y-1 px-1 py-3",
              a.status === "CLOSED" && "text-muted-ink",
            )}
          >
            <div className="min-w-0 flex-1 basis-64">
              {/* The link's ::after covers the row, so the row is one big target. */}
              <Link
                href={`/staff/assessments/${a.id}`}
                className="focus-visible:after:outline-ring font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2"
              >
                {a.title}
              </Link>
              <p className="text-muted-ink text-[14px]">
                {a.module.code} {a.module.title} ({a.module.programme.code}) · Deadline{" "}
                {formatDateTime(a.deadline)}
                {a.status === "OPEN" && `, ${dueWording(a.deadline).toLowerCase()}`}
              </p>
            </div>
            <p className="text-[14px] tabular-nums">
              {a.status === "DRAFT" ? "Not published yet" : `${a.onTime} on time · ${a.late} late`}
            </p>
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </li>
        );
      })}
    </ul>
  );
}
