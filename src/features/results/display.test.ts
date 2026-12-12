import { describe, expect, it } from "vitest";
import { describeMarkEvent } from "./display";

const none = {
  fromScore: null,
  toScore: null,
  withheldReason: null,
  withheldNote: null,
  boardDate: null,
};

describe("describeMarkEvent", () => {
  it("shows scores for entering, changing and clearing", () => {
    expect(describeMarkEvent({ ...none, action: "ENTERED", toScore: 58 })).toBe("Entered 58");
    expect(describeMarkEvent({ ...none, action: "CHANGED", fromScore: 41, toScore: 39 })).toBe(
      "Changed 41 → 39",
    );
    expect(describeMarkEvent({ ...none, action: "CLEARED", fromScore: 40 })).toBe(
      "Cleared (was 40)",
    );
  });

  it("shows the board date, and the withhold reason with any note", () => {
    expect(
      describeMarkEvent({ ...none, action: "SIGNED_OFF", boardDate: new Date("2026-12-05") }),
    ).toBe("Signed off, exam board 5 Dec 2026");
    expect(
      describeMarkEvent({
        ...none,
        action: "WITHHELD",
        withheldReason: "OTHER",
        withheldNote: "Appeal",
      }),
    ).toBe("Withheld: Other, “Appeal”");
    expect(describeMarkEvent({ ...none, action: "LIFTED" })).toBe("Withhold lifted");
  });
});
