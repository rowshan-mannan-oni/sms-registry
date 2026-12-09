import { describe, expect, it } from "vitest";
import {
  addDays,
  dateOnly,
  daysBetween,
  todayInLondon,
  fromLondonDateTime,
  toLondonDateTime,
} from "./dates";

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

describe("fromLondonDateTime / toLondonDateTime", () => {
  it("reads a winter time as GMT and a summer time as BST", () => {
    expect(fromLondonDateTime("2026-12-20T12:00")?.toISOString()).toBe("2026-12-20T12:00:00.000Z");
    expect(fromLondonDateTime("2026-07-20T12:00")?.toISOString()).toBe("2026-07-20T11:00:00.000Z");
  });

  it("handles the days the clocks change", () => {
    // Clocks go forward at 01:00 GMT on 28 March 2027: 00:30 is GMT, 02:30 is BST.
    expect(fromLondonDateTime("2027-03-28T00:30")?.toISOString()).toBe("2027-03-28T00:30:00.000Z");
    expect(fromLondonDateTime("2027-03-28T02:30")?.toISOString()).toBe("2027-03-28T01:30:00.000Z");
    // 01:30 that night never happens in the UK.
    expect(fromLondonDateTime("2027-03-28T01:30")).toBeNull();
    // 01:30 on 25 October 2026 happens twice; the second (GMT) is used.
    expect(fromLondonDateTime("2026-10-25T01:30")?.toISOString()).toBe("2026-10-25T01:30:00.000Z");
  });

  it.each(["2026-02-30T12:00", "2026-12-20", "2026-12-20T24:00", "2026-12-20 12:00", ""])(
    "refuses %j",
    (input) => {
      expect(fromLondonDateTime(input)).toBeNull();
    },
  );

  it("round-trips", () => {
    const at = new Date("2026-06-01T08:15:00Z");
    expect(toLondonDateTime(at)).toBe("2026-06-01T09:15");
    expect(fromLondonDateTime(toLondonDateTime(at))).toEqual(at);
  });
});
