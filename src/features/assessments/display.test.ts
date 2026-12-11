import { describe, expect, it } from "vitest";
import { dueWording, groupStudentAssessments, studentAssessmentBadge } from "./display";

// 23:30 UTC on 9 Dec is still 9 Dec in London (GMT).
const now = new Date("2026-12-09T23:30:00Z");

describe("dueWording", () => {
  it("counts UK calendar days, not 24-hour periods", () => {
    expect(dueWording(new Date("2026-12-09T23:45:00Z"), now)).toBe("Due today");
    expect(dueWording(new Date("2026-12-10T00:15:00Z"), now)).toBe("Due tomorrow");
    expect(dueWording(new Date("2026-12-12T12:00:00Z"), now)).toBe("Due in 3 days");
  });

  it("says when the deadline has passed", () => {
    expect(dueWording(new Date("2026-12-09T12:00:00Z"), now)).toBe("Deadline passed today");
    expect(dueWording(new Date("2026-12-08T12:00:00Z"), now)).toBe("Deadline passed 1 day ago");
  });
});

describe("studentAssessmentBadge", () => {
  const open = {
    status: "OPEN" as const,
    deadline: new Date("2026-12-20T12:00:00Z"),
    submission: null,
  };
  const passed = { ...open, deadline: new Date("2026-12-01T12:00:00Z") };

  it("shows what was handed in first", () => {
    expect(
      studentAssessmentBadge({ ...passed, submission: { isLate: true } }, true, now).label,
    ).toBe("Late");
    expect(
      studentAssessmentBadge({ ...open, submission: { isLate: false } }, true, now).label,
    ).toBe("On time");
  });

  it("is red only for an enrolled student who hasn't submitted", () => {
    expect(studentAssessmentBadge(passed, true, now)).toEqual({ label: "Overdue", tone: "alert" });
    expect(studentAssessmentBadge({ ...passed, status: "CLOSED" }, true, now).tone).toBe("alert");
    expect(studentAssessmentBadge(passed, false, now)).toEqual({
      label: "Not submitted",
      tone: "neutral",
    });
    expect(studentAssessmentBadge(open, true, now).label).toBe("To do");
  });
});

describe("groupStudentAssessments", () => {
  // Wednesday 9 Dec 2026, 10:00 UK time.
  const now = new Date("2026-12-09T10:00:00Z");
  const at = (iso: string) => new Date(iso);
  const a = (
    id: string,
    deadline: string,
    extra: Partial<{ status: "OPEN" | "CLOSED"; submission: object }> = {},
  ) => ({
    id,
    deadline: at(deadline),
    status: extra.status ?? ("OPEN" as const),
    submission: extra.submission ?? null,
  });
  const ids = (groups: { group: string; items: { id: string }[] }[]) =>
    groups.map((g) => [g.group, g.items.map((i) => i.id)]);

  it("puts missed work first, then this week, later and handed in", () => {
    const groups = groupStudentAssessments(
      [
        a("later", "2026-12-25T12:00:00Z"),
        a("done-old", "2026-11-01T12:00:00Z", { submission: {} }),
        a("week", "2026-12-16T12:00:00Z"),
        a("missed", "2026-12-08T12:00:00Z"),
        a("done-new", "2026-12-20T12:00:00Z", { submission: {} }),
        a("soon", "2026-12-10T12:00:00Z"),
      ],
      now,
    );
    expect(ids(groups)).toEqual([
      ["pastDeadline", ["missed"]],
      ["dueThisWeek", ["soon", "week"]],
      ["later", ["later"]],
      ["handedIn", ["done-new", "done-old"]],
    ]);
  });

  it("counts seven UK calendar days as this week, the eighth as later", () => {
    const groups = groupStudentAssessments(
      [a("day7", "2026-12-16T23:30:00Z"), a("day8", "2026-12-17T00:30:00Z")],
      now,
    );
    expect(ids(groups)).toEqual([
      ["dueThisWeek", ["day7"]],
      ["later", ["day8"]],
    ]);
  });

  it("treats exactly the deadline as passed, and closed work as past deadline", () => {
    const groups = groupStudentAssessments(
      [
        a("now", now.toISOString()),
        a("closed-early", "2027-01-10T12:00:00Z", { status: "CLOSED" }),
      ],
      now,
    );
    expect(ids(groups)).toEqual([["pastDeadline", ["now", "closed-early"]]]);
  });

  it("leaves out empty groups", () => {
    expect(groupStudentAssessments([], now)).toEqual([]);
  });
});
