import { GRADE_BANDS, MAX_SCORE, MIN_SCORE } from "@/lib/config";

export type Classification = (typeof GRADE_BANDS)[number]["classification"];

export function isValidScore(score: number): boolean {
  return Number.isInteger(score) && score >= MIN_SCORE && score <= MAX_SCORE;
}

/** Pass ≥ 40, Merit ≥ 60, Distinction ≥ 70 (from the brief); anything lower is a Fail. */
export function classify(score: number): Classification {
  if (!isValidScore(score)) {
    throw new RangeError(`Score must be a whole number from ${MIN_SCORE} to ${MAX_SCORE}.`);
  }
  // GRADE_BANDS is ordered highest first, and the last band starts at 0, so a match is guaranteed.
  return GRADE_BANDS.find((band) => score >= band.min)!.classification;
}
