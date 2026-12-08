import { describe, expect, it } from "vitest";
import { addDays, dateOnly, daysBetween, todayInLondon } from "./dates";

describe("todayInLondon", () => {
  it("uses the UK calendar date, not UTC", () => {
    // 23:30 UTC on 30 June is already 1 July in London (BST, UTC+1).
    expect(todayInLondon(new Date("2026-06-30T23:30:00Z"))).toEqual(dateOnly("2026-07-01"));
    // In winter (GMT) London and UTC agree.
    expect(todayInLondon(new Date("2026-12-08T23:30:00Z"))).toEqual(dateOnly("2026-12-08"));
  });
});

describe("dateOnly", () => {
  it("rejects impossible dates instead of rolling them over", () => {
    expect(() => dateOnly("2026-02-30")).toThrow();
    expect(() => dateOnly("not-a-date")).toThrow();
  });
});

describe("addDays / daysBetween", () => {
  it("stay exact across the UK clock change", () => {
    // UK clocks go back on 25 Oct 2026; UTC-midnight dates are unaffected.
    const before = dateOnly("2026-10-24");
    expect(addDays(before, 2)).toEqual(dateOnly("2026-10-26"));
    expect(daysBetween(before, dateOnly("2026-10-26"))).toBe(2);
  });
});
