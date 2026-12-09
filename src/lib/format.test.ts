import { describe, expect, it } from "vitest";
import { formatList, formatLongDate } from "./format";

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
