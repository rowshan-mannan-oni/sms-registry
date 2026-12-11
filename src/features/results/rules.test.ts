import { describe, expect, it } from "vitest";
import { classify, feeHoldApplies, isValidScore, markStage, planMarkChange } from "./rules";

describe("classify", () => {
  it.each([
    [0, "FAIL"],
    [39, "FAIL"],
    [40, "PASS"],
    [59, "PASS"],
    [60, "MERIT"],
    [69, "MERIT"],
    [70, "DISTINCTION"],
    [100, "DISTINCTION"],
  ])("%i â†’ %s", (score, expected) => {
    expect(classify(score)).toBe(expected);
  });

  it.each([-1, 101, 59.5, Number.NaN])("rejects invalid score %s", (score) => {
    expect(() => classify(score)).toThrow(RangeError);
  });
});

describe("isValidScore", () => {
  it("accepts whole numbers from 0 to 100 only", () => {
    expect(isValidScore(0)).toBe(true);
    expect(isValidScore(100)).toBe(true);
    expect(isValidScore(100.5)).toBe(false);
    expect(isValidScore(-1)).toBe(false);
  });
});

describe("planMarkChange", () => {
  const draft = { score: 55, status: "DRAFT" as const };
  const published = { score: 55, status: "PUBLISHED" as const };
  const withheld = { score: 55, status: "WITHHELD" as const };

  it("creates a mark in an empty cell, and ignores an empty cell with no mark", () => {
    expect(planMarkChange(null, 62)).toEqual({ kind: "create", score: 62 });
    expect(planMarkChange(null, null)).toEqual({ kind: "none" });
  });

  it("accepts 0 and 100 and refuses anything else", () => {
    expect(planMarkChange(null, 0).kind).toBe("create");
    expect(planMarkChange(null, 100).kind).toBe("create");
    for (const bad of [-1, 101, 65.5, Number.NaN]) {
      expect(planMarkChange(null, bad).kind).toBe("refuse");
    }
  });

  it("leaves an unchanged score alone, so a released mark stays released", () => {
    expect(planMarkChange(published, 55)).toEqual({ kind: "none" });
    expect(planMarkChange(withheld, 55)).toEqual({ kind: "none" });
  });

  it("returns a changed published mark to draft", () => {
    expect(planMarkChange(published, 58)).toEqual({
      kind: "update",
      score: 58,
      wasPublished: true,
    });
    expect(planMarkChange(draft, 60)).toEqual({ kind: "update", score: 60, wasPublished: false });
  });

  it("removes a draft, but never a published mark", () => {
    expect(planMarkChange(draft, null)).toEqual({ kind: "delete" });
    expect(planMarkChange(published, null).kind).toBe("refuse");
  });

  it("refuses to change or remove a withheld mark: the Registry lifts it first", () => {
    expect(planMarkChange(withheld, 40)).toMatchObject({
      kind: "refuse",
      reason: expect.stringMatching(/withheld/),
    });
    expect(planMarkChange(withheld, null)).toMatchObject({
      kind: "refuse",
      reason: expect.stringMatching(/withheld/),
    });
  });
});

describe("feeHoldApplies", () => {
  it("hides results only while fees are overdue and nobody has waived it", () => {
    expect(feeHoldApplies(true, null)).toBe(true);
    expect(feeHoldApplies(true, new Date())).toBe(false);
    expect(feeHoldApplies(false, null)).toBe(false);
    expect(feeHoldApplies(false, new Date())).toBe(false);
  });
});

describe("markStage", () => {
  const signedOffAt = new Date("2026-12-01T10:00:00Z");

  it("a draft waits for sign-off, then for publishing", () => {
    expect(markStage({ status: "DRAFT", signedOffAt: null })).toBe("AWAITING_SIGN_OFF");
    expect(markStage({ status: "DRAFT", signedOffAt })).toBe("SIGNED_OFF");
  });

  it("published and withheld marks keep their status", () => {
    expect(markStage({ status: "PUBLISHED", signedOffAt })).toBe("PUBLISHED");
    expect(markStage({ status: "WITHHELD", signedOffAt: null })).toBe("WITHHELD");
  });
});
