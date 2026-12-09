import { describe, expect, it } from "vitest";
import { dueWording, studentAssessmentBadge } from "./display";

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
