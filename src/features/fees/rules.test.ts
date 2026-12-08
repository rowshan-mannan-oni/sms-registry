import { describe, expect, it } from "vitest";
import { dateOnly } from "@/lib/dates";
import { summariseAccount, tuitionDueDate, tuitionFeePence } from "./rules";

const today = dateOnly("2026-12-08");
const charge = (amountPence: number, due: string) => ({ amountPence, dueDate: dateOnly(due) });
const paid = (amountPence: number) => ({ amountPence, voidedAt: null });
const voided = (amountPence: number) => ({ amountPence, voidedAt: new Date("2026-11-01") });

describe("summariseAccount", () => {
  it("is all zeros for a student with no charges or payments", () => {
    const s = summariseAccount([], [], today);
    expect(s).toMatchObject({ balancePence: 0, overduePence: 0, isOverdue: false, daysOverdue: 0 });
  });

  it("flags the unpaid part of a past-due charge as overdue", () => {
    const s = summariseAccount([charge(950_000, "2026-10-01")], [paid(300_000)], today);
    expect(s.outstandingPence).toBe(650_000);
    expect(s.overduePence).toBe(650_000);
    expect(s.daysOverdue).toBe(68);
    expect(s.isOverdue).toBe(true);
  });

  it("does not flag money that is owed but not yet due", () => {
    const s = summariseAccount([charge(950_000, "2027-01-15")], [], today);
    expect(s.outstandingPence).toBe(950_000);
    expect(s.isOverdue).toBe(false);
  });

  it("is not overdue on the due date itself, only the day after", () => {
    const onDueDate = summariseAccount([charge(1000, "2026-12-08")], [], today);
    const dayAfter = summariseAccount([charge(1000, "2026-12-07")], [], today);
    expect(onDueDate.isOverdue).toBe(false);
    expect(dayAfter.isOverdue).toBe(true);
    expect(dayAfter.daysOverdue).toBe(1);
  });

  it("applies payments to the oldest charge first", () => {
    // £500 paid against an overdue £400 and a future £600: the overdue one is cleared.
    const s = summariseAccount(
      [charge(60_000, "2027-02-01"), charge(40_000, "2026-10-01")],
      [paid(50_000)],
      today,
    );
    expect(s.outstandingPence).toBe(50_000);
    expect(s.isOverdue).toBe(false);
  });

  it("reports days overdue from the oldest unpaid charge", () => {
    const s = summariseAccount(
      [charge(10_000, "2026-11-01"), charge(10_000, "2026-10-01")],
      [paid(5_000)],
      today,
    );
    expect(s.overduePence).toBe(15_000);
    expect(s.oldestOverdueDueDate).toEqual(dateOnly("2026-10-01"));
    expect(s.daysOverdue).toBe(68);
  });

  it("ignores voided payments", () => {
    const s = summariseAccount([charge(100_000, "2026-10-01")], [voided(100_000)], today);
    expect(s.paidPence).toBe(0);
    expect(s.overduePence).toBe(100_000);
  });

  it("treats a negative adjustment (scholarship) as a credit", () => {
    const s = summariseAccount(
      [charge(950_000, "2026-10-01"), charge(-200_000, "2026-10-01")],
      [paid(750_000)],
      today,
    );
    expect(s.balancePence).toBe(0);
    expect(s.isOverdue).toBe(false);
  });

  it("reports an overpayment as credit, never as negative outstanding", () => {
    const s = summariseAccount([charge(100_000, "2026-10-01")], [paid(120_000)], today);
    expect(s.outstandingPence).toBe(0);
    expect(s.creditPence).toBe(20_000);
    expect(s.balancePence).toBe(-20_000);
    expect(s.isOverdue).toBe(false);
  });
});

describe("tuitionFeePence", () => {
  const programme = { homeFeePence: 953_500, internationalFeePence: 1_950_000 };

  it("charges by fee status", () => {
    expect(tuitionFeePence(programme, "HOME")).toBe(953_500);
    expect(tuitionFeePence(programme, "INTERNATIONAL")).toBe(1_950_000);
  });
});

describe("tuitionDueDate", () => {
  it("is 1 October for students who enrol in good time", () => {
    expect(tuitionDueDate(2026, dateOnly("2026-08-15"))).toEqual(dateOnly("2026-10-01"));
  });

  it("gives late enrollers 30 days to pay", () => {
    expect(tuitionDueDate(2026, dateOnly("2026-09-20"))).toEqual(dateOnly("2026-10-20"));
    expect(tuitionDueDate(2026, dateOnly("2026-11-10"))).toEqual(dateOnly("2026-12-10"));
  });
});
