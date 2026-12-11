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

export type MarkStatus = "DRAFT" | "PUBLISHED" | "WITHHELD";

/** What saving one marksheet cell does to the mark already there (if any). */
export type MarkChange =
  | { kind: "none" }
  | { kind: "create"; score: number }
  /** A changed score is a new, unchecked result: back to DRAFT, decision cleared. */
  | { kind: "update"; score: number; wasReleased: boolean }
  | { kind: "delete" }
  | { kind: "refuse"; reason: string };

/**
 * `score` is the cell's value: a whole number 0–100, or null for an empty cell.
 * A student who has seen a mark never has it silently changed or removed: editing a
 * published or withheld mark returns it to DRAFT for the Registry to release again, and
 * it can't be emptied (enter the corrected score instead).
 */
export function planMarkChange(
  existing: { score: number; status: MarkStatus } | null,
  score: number | null,
): MarkChange {
  if (score !== null && !isValidScore(score)) {
    return { kind: "refuse", reason: `Enter a whole number from ${MIN_SCORE} to ${MAX_SCORE}.` };
  }
  if (!existing) return score === null ? { kind: "none" } : { kind: "create", score };
  if (score === null) {
    return existing.status === "DRAFT"
      ? { kind: "delete" }
      : {
          kind: "refuse",
          reason: "This mark has been released, so it can't be removed. Enter the corrected score.",
        };
  }
  if (score === existing.score) return { kind: "none" };
  return { kind: "update", score, wasReleased: existing.status !== "DRAFT" };
}

/**
 * Per student, the brief's "publish or withhold". Publishing releases drafts and lifts a
 * withhold; withholding covers drafts and what's already published.
 */
export const RELEASE_FROM: Record<"PUBLISHED" | "WITHHELD", readonly MarkStatus[]> = {
  PUBLISHED: ["DRAFT", "WITHHELD"],
  WITHHELD: ["DRAFT", "PUBLISHED"],
};
