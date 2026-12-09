import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatList, formatLongDate, formatMoney } from "./format";

describe("formatLongDate", () => {
  it("writes the UK date in full", () => {
    expect(formatLongDate(new Date("2026-12-09T12:00:00Z"))).toBe("Wednesday 9 December 2026");
  });

  it("uses the UK calendar day, not the server's (UTC)", () => {
    // 23:30 UTC on 30 June is already 1 July in London (BST).
    expect(formatLongDate(new Date("2026-06-30T23:30:00Z"))).toBe("Wednesday 1 July 2026");
  });
});

describe("formatList", () => {
  it("joins with commas and 'and', no Oxford comma", () => {
    expect(formatList(["9 enrolled", "1 deferred", "1 withdrawn"])).toBe(
      "9 enrolled, 1 deferred and 1 withdrawn",
    );
    expect(formatList(["9 enrolled"])).toBe("9 enrolled");
  });
});

describe("formatDate / formatDateTime", () => {
  it("uses a written month and UK time", () => {
    expect(formatDate(new Date("2026-12-09T00:00:00Z"))).toBe("9 Dec 2026");
    // 11:00 UTC in July is 12:00 in London (BST).
    expect(formatDateTime(new Date("2026-07-16T11:00:00Z"))).toBe("16 Jul 2026, 12:00");
  });
});

describe("formatMoney", () => {
  it("formats pence as pounds", () => {
    expect(formatMoney(953_500)).toBe("£9,535.00");
    expect(formatMoney(5)).toBe("£0.05");
    expect(formatMoney(0)).toBe("£0.00");
  });
});
