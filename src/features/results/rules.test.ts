import { describe, expect, it } from "vitest";
import {
  classify,
  degreeResult,
  feeHoldApplies,
  isValidScore,
  markStage,
  moduleResult,
  planMarkChange,
} from "./rules";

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

describe("moduleResult", () => {
  it("weights each mark and rounds half up", () => {
    // 0.4 × 65 + 0.6 × 74 = 70.4 → 70; 0.5 × 69 + 0.5 × 70 = 69.5 → 70
    expect(
      moduleResult([
        { weight: 40, score: 65 },
        { weight: 60, score: 74 },
      ]),
    ).toEqual({
      complete: true,
      mark: 70,
      classification: "DISTINCTION",
    });
    expect(
      moduleResult([
        { weight: 50, score: 69 },
        { weight: 50, score: 70 },
      ]),
    ).toMatchObject({
      mark: 70,
    });
  });

  it("is in progress while a mark is missing, saying how much is released", () => {
    expect(
      moduleResult([
        { weight: 30, score: 61 },
        { weight: 70, score: null },
      ]),
    ).toEqual({
      complete: false,
      released: 30,
    });
  });

  it("is in progress while the weights don't add up to 100% or one isn't set", () => {
    expect(moduleResult([{ weight: 40, score: 80 }])).toEqual({ complete: false, released: 40 });
    expect(moduleResult([{ weight: null, score: 80 }])).toEqual({ complete: false, released: 0 });
    expect(moduleResult([])).toEqual({ complete: false, released: 0 });
  });
});

describe("degreeResult", () => {
  const done = (mark: number) => moduleResult([{ weight: 100, score: mark }]);

  it("is null until a module is complete", () => {
    expect(degreeResult([{ code: "A", credits: 15, result: moduleResult([]) }])).toBeNull();
  });

  it("weights completed modules by credits; provisional until all are complete", () => {
    // (30 × 58 + 15 × 73) / 45 = 63
    expect(
      degreeResult([
        { code: "A", credits: 30, result: done(58) },
        { code: "B", credits: 15, result: done(73) },
        { code: "C", credits: 15, result: moduleResult([]) },
      ]),
    ).toEqual({ mark: 63, classification: "MERIT", credits: 45, totalCredits: 60, failed: [] });
  });

  it("is a Fail while any module is failed, whatever the average", () => {
    expect(
      degreeResult([
        { code: "A", credits: 60, result: done(90) },
        { code: "B", credits: 15, result: done(35) },
      ]),
    ).toMatchObject({ mark: 79, classification: "FAIL", failed: ["B"] });
  });
});
