import { describe, expect, it } from "vitest";
import { enrolSchema, statusChangeSchema, studentFiltersSchema } from "./schemas";

const valid = {
  fullName: "  Zoë O'Connor-Nguyễn ",
  email: " Zoe.OConnor@Uni.Example ",
  dateOfBirth: "2007-02-28",
  programmeId: "prog_1",
  feeStatus: "HOME",
  academicYear: "2026/27",
};

describe("enrolSchema", () => {
  it("accepts any real name and normalises name and email", () => {
    const parsed = enrolSchema.parse(valid);
    expect(parsed.fullName).toBe("Zoë O'Connor-Nguyễn");
    expect(parsed.email).toBe("zoe.oconnor@uni.example");
  });

  it("asks for a missing date of birth instead of calling it unreal", () => {
    const result = enrolSchema.safeParse({ ...valid, dateOfBirth: "" });
    expect(result.error?.flatten().fieldErrors.dateOfBirth).toEqual(["Enter the date of birth."]);
  });

  it.each([
    ["blank name", { fullName: "   " }, "fullName"],
    ["bad email", { email: "not-an-email" }, "email"],
    ["impossible date", { dateOfBirth: "2007-02-30" }, "dateOfBirth"],
    ["wrong date format", { dateOfBirth: "28/02/2007" }, "dateOfBirth"],
    ["no programme", { programmeId: "" }, "programmeId"],
    ["unknown fee status", { feeStatus: "EU" }, "feeStatus"],
    ["non-consecutive session", { academicYear: "2026/28" }, "academicYear"],
  ])("rejects %s", (_label, change, field) => {
    const result = enrolSchema.safeParse({ ...valid, ...change });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual([field]);
  });
});

describe("statusChangeSchema", () => {
  it("trims the reason and requires the status that was seen", () => {
    expect(
      statusChangeSchema.parse({ to: "DEFERRED", reason: " Medical ", expectedFrom: "ENROLLED" }),
    ).toEqual({ to: "DEFERRED", reason: "Medical", expectedFrom: "ENROLLED" });
    expect(statusChangeSchema.safeParse({ to: "DEFERRED" }).success).toBe(false);
  });
});

describe("studentFiltersSchema", () => {
  it("keeps good filters", () => {
    expect(
      studentFiltersSchema.parse({ q: " ali ", status: "ENROLLED", year: "2026/27", page: "3" }),
    ).toEqual({ q: "ali", status: "ENROLLED", year: "2026/27", page: 3 });
  });

  it("ignores bad values instead of failing", () => {
    expect(
      studentFiltersSchema.parse({ q: "", status: "HACKED", year: "2026", page: "-4" }),
    ).toEqual({ q: undefined, status: undefined, year: undefined, page: 1 });
    expect(studentFiltersSchema.parse({ page: "abc" }).page).toBe(1);
    expect(studentFiltersSchema.parse({}).page).toBe(1);
  });
});
