import { describe, expect, it } from "vitest";
import { dateOnly } from "@/lib/dates";
import {
  academicYearFor,
  ageOn,
  checkStatusChange,
  enrollableSessions,
  formatStudentNumber,
  isPlausibleEnrolmentAge,
  isValidAcademicYear,
} from "./rules";

describe("formatStudentNumber", () => {
  it("pads the sequence to four digits", () => {
    expect(formatStudentNumber(2026, 1)).toBe("SMS-2026-0001");
    expect(formatStudentNumber(2026, 123)).toBe("SMS-2026-0123");
  });

  it("widens past 9999 instead of wrapping or truncating", () => {
    expect(formatStudentNumber(2026, 10000)).toBe("SMS-2026-10000");
  });
});

describe("academicYearFor", () => {
  it("starts a new session in September", () => {
    expect(academicYearFor(dateOnly("2026-08-31"))).toBe("2025/26");
    expect(academicYearFor(dateOnly("2026-09-01"))).toBe("2026/27");
  });

  it("handles the century boundary", () => {
    expect(academicYearFor(dateOnly("2099-10-01"))).toBe("2099/00");
  });
});

describe("isValidAcademicYear", () => {
  it.each(["2026/27", "2099/00"])("accepts %s", (value) => {
    expect(isValidAcademicYear(value)).toBe(true);
  });

  it.each(["2026/28", "2026-27", "26/27", "2026/2027", ""])("rejects %s", (value) => {
    expect(isValidAcademicYear(value)).toBe(false);
  });
});

describe("ageOn", () => {
  it("counts a birthday only once it has been reached", () => {
    const dob = dateOnly("2008-03-15");
    expect(ageOn(dob, dateOnly("2026-03-14"))).toBe(17);
    expect(ageOn(dob, dateOnly("2026-03-15"))).toBe(18);
  });

  it("rejects implausible enrolment ages", () => {
    const today = dateOnly("2026-12-08");
    expect(isPlausibleEnrolmentAge(dateOnly("2010-12-09"), today)).toBe(false); // 15
    expect(isPlausibleEnrolmentAge(dateOnly("2010-12-08"), today)).toBe(true); // 16 today
    expect(isPlausibleEnrolmentAge(dateOnly("2030-01-01"), today)).toBe(false); // future
  });
});

describe("checkStatusChange", () => {
  it("requires a reason to defer or withdraw", () => {
    expect(checkStatusChange("ENROLLED", "WITHDRAWN").ok).toBe(false);
    expect(checkStatusChange("ENROLLED", "WITHDRAWN", "   ").ok).toBe(false);
    expect(checkStatusChange("ENROLLED", "WITHDRAWN", "Financial hardship").ok).toBe(true);
    expect(checkStatusChange("ENROLLED", "DEFERRED").ok).toBe(false);
  });

  it("does not require a reason to complete or resume", () => {
    expect(checkStatusChange("ENROLLED", "COMPLETED").ok).toBe(true);
    expect(checkStatusChange("DEFERRED", "ENROLLED").ok).toBe(true);
  });

  it("explains why a change is refused", () => {
    expect(checkStatusChange("ENROLLED", "ENROLLED")).toEqual({
      ok: false,
      error: "The student is already enrolled.",
    });
    expect(checkStatusChange("COMPLETED", "WITHDRAWN")).toEqual({
      ok: false,
      error: "A completed student can't be marked withdrawn.",
    });
  });

  it("treats COMPLETED as final", () => {
    expect(checkStatusChange("COMPLETED", "ENROLLED").ok).toBe(false);
  });

  it("rejects changes that skip the normal path or change nothing", () => {
    expect(checkStatusChange("WITHDRAWN", "COMPLETED").ok).toBe(false);
    expect(checkStatusChange("ENROLLED", "ENROLLED").ok).toBe(false);
  });
});

describe("enrollableSessions", () => {
  it("offers the current and the next session", () => {
    expect(enrollableSessions(dateOnly("2026-12-09"))).toEqual(["2026/27", "2027/28"]);
  });

  it("rolls over on 1 September", () => {
    expect(enrollableSessions(dateOnly("2027-08-31"))).toEqual(["2026/27", "2027/28"]);
    expect(enrollableSessions(dateOnly("2027-09-01"))).toEqual(["2027/28", "2028/29"]);
  });
});
