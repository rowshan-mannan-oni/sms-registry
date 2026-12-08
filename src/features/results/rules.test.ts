import { describe, expect, it } from "vitest";
import { classify, isValidScore } from "./rules";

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
  ])("%i → %s", (score, expected) => {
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
