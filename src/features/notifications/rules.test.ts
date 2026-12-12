import { describe, expect, it } from "vitest";
import { dueSoon, notificationHref, notificationText } from "./rules";

describe("notificationText", () => {
  it("names the assessment, and the poster for comments", () => {
    expect(notificationText("ASSESSMENT_PUBLISHED", "Essay", null)).toBe("New assessment: Essay");
    expect(notificationText("COMMENT_REPLY", "Essay", "Dr Carter")).toBe(
      "Dr Carter replied on Essay",
    );
    expect(notificationText("MARKS_SIGNED_OFF", "Essay", null)).toBe(
      "Marks for Essay are signed off, ready to publish",
    );
  });
});

describe("notificationHref", () => {
  it("opens the student's or the staff page, at the thread or the marks", () => {
    expect(notificationHref("MARKS_PUBLISHED", false, "a1")).toBe("/student/assessments/a1");
    expect(notificationHref("COMMENT_QUESTION", true, "a1")).toBe(
      "/staff/assessments/a1#comments-heading",
    );
    expect(notificationHref("MARKS_SIGNED_OFF", true, "a1")).toBe(
      "/staff/assessments/a1?tab=marks",
    );
  });
});

describe("dueSoon", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const hours = (h: number) => new Date(now.getTime() + h * 3_600_000);
  const a = (id: string, deadline: Date, extra: object = {}) => ({
    id,
    status: "OPEN",
    deadline,
    submission: null,
    ...extra,
  });

  it("keeps open, not handed in, due within 48 hours, soonest first", () => {
    const list = [
      a("later", hours(30)),
      a("soon", hours(2)),
      a("edge", hours(48)),
      a("too far", hours(49)),
      a("passed", hours(-1)),
      a("handed in", hours(5), { submission: { id: "s" } }),
      a("closed", hours(5), { status: "CLOSED" }),
    ];
    expect(dueSoon(list, now).map((x) => x.id)).toEqual(["soon", "later", "edge"]);
  });
});
