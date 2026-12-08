import { describe, expect, it } from "vitest";
import { decideSubmission, isLate, type SubmissionAttempt } from "./rules";

const deadline = new Date("2026-12-01T12:00:00Z");

function attempt(overrides: Partial<SubmissionAttempt> = {}): SubmissionAttempt {
  return {
    now: new Date("2026-11-30T09:00:00Z"),
    studentStatus: "ENROLLED",
    studentProgrammeId: "prog-cs",
    assessment: { programmeId: "prog-cs", status: "OPEN", deadline },
    existing: null,
    ...overrides,
  };
}

describe("isLate", () => {
  it("is on time exactly at the deadline and late one millisecond after", () => {
    expect(isLate(deadline, deadline)).toBe(false);
    expect(isLate(new Date(deadline.getTime() + 1), deadline)).toBe(true);
  });
});

describe("decideSubmission", () => {
  it("accepts a first submission before the deadline", () => {
    expect(decideSubmission(attempt())).toEqual({
      allowed: true,
      isLate: false,
      isResubmission: false,
    });
  });

  it("allows resubmission before the deadline", () => {
    const decision = decideSubmission(
      attempt({ existing: { submittedAt: new Date("2026-11-29T10:00:00Z") } }),
    );
    expect(decision).toEqual({ allowed: true, isLate: false, isResubmission: true });
  });

  it("accepts a first submission after the deadline, flagged late", () => {
    const decision = decideSubmission(attempt({ now: new Date("2026-12-02T09:00:00Z") }));
    expect(decision).toEqual({ allowed: true, isLate: true, isResubmission: false });
  });

  it("refuses any resubmission after the deadline", () => {
    const decision = decideSubmission(
      attempt({
        now: new Date("2026-12-02T09:00:00Z"),
        existing: { submittedAt: new Date("2026-11-29T10:00:00Z") },
      }),
    );
    expect(decision.allowed).toBe(false);
  });

  it("refuses closed assessments, even before the deadline", () => {
    const closed = attempt({ assessment: { programmeId: "prog-cs", status: "CLOSED", deadline } });
    expect(decideSubmission(closed).allowed).toBe(false);
  });

  it.each(["DEFERRED", "WITHDRAWN", "COMPLETED"] as const)(
    "refuses %s students",
    (studentStatus) => {
      expect(decideSubmission(attempt({ studentStatus })).allowed).toBe(false);
    },
  );

  it("refuses students from another programme", () => {
    expect(decideSubmission(attempt({ studentProgrammeId: "prog-ds" })).allowed).toBe(false);
  });
});
