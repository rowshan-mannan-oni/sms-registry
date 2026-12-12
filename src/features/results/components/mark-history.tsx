import { formatDateTime } from "@/lib/format";
import { describeMarkEvent } from "../display";
import type { AssessmentMarkEvent, StudentMark } from "../queries";

type Event = StudentMark["history"][number] | AssessmentMarkEvent;

/** A mark's history for staff, newest first. With students, it's an assessment's history. */
export function MarkHistory({ events }: { events: Event[] }) {
  return (
    <ol className="divide-border border-border divide-y border-y text-[14px]">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
          <span>
            {"student" in e && <span className="font-semibold">{e.student.fullName}: </span>}
            {describeMarkEvent(e)}
          </span>
          <span className="text-muted-ink tabular-nums">
            {formatDateTime(e.at)}, {e.actor.name}
          </span>
        </li>
      ))}
    </ol>
  );
}
