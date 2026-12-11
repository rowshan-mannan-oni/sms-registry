import { describe, expect, it } from "vitest";
import { classify, isValidScore, planMarkChange, RELEASE_FROM } from "./rules";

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
  });

  it("returns a changed released mark to draft", () => {
    expect(planMarkChange(published, 58)).toEqual({ kind: "update", score: 58, wasReleased: true });
    expect(planMarkChange(withheld, 40)).toEqual({ kind: "update", score: 40, wasReleased: true });
    expect(planMarkChange(draft, 60)).toEqual({ kind: "update", score: 60, wasReleased: false });
  });

  it("removes a draft, but never a released mark", () => {
    expect(planMarkChange(draft, null)).toEqual({ kind: "delete" });
    expect(planMarkChange(published, null).kind).toBe("refuse");
    expect(planMarkChange(withheld, null).kind).toBe("refuse");
  });
});

describe("RELEASE_FROM", () => {
  it("publishing lifts a withhold; withholding covers published marks", () => {
    expect(RELEASE_FROM.PUBLISHED).toEqual(["DRAFT", "WITHHELD"]);
    expect(RELEASE_FROM.WITHHELD).toEqual(["DRAFT", "PUBLISHED"]);
  });
});
