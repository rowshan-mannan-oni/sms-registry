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
  | { kind: "update"; score: number; wasPublished: boolean }
  | { kind: "delete" }
  | { kind: "refuse"; reason: string };

/**
 * `score` is the cell's value: a whole number 0–100, or null for an empty cell.
 * A student who has seen a mark never has it silently changed or removed: editing a
 * published mark returns it to DRAFT for the academic to publish again, and it can't be
 * emptied (enter the corrected score instead). A withheld mark is the Registry's
 * decision, so it can't be changed until they lift the withhold.
 */
export function planMarkChange(
  existing: { score: number; status: MarkStatus } | null,
  score: number | null,
): MarkChange {
  if (score !== null && !isValidScore(score)) {
    return { kind: "refuse", reason: `Enter a whole number from ${MIN_SCORE} to ${MAX_SCORE}.` };
  }
  if (!existing) return score === null ? { kind: "none" } : { kind: "create", score };
  if (score === existing.score) return { kind: "none" };
  if (existing.status === "WITHHELD") {
    return {
      kind: "refuse",
      reason: "The Registry has withheld this mark. Ask them to lift the withhold first.",
    };
  }
  if (score === null) {
    return existing.status === "DRAFT"
      ? { kind: "delete" }
      : {
          kind: "refuse",
          reason:
            "This mark has been published, so it can't be removed. Enter the corrected score.",
        };
  }
  return { kind: "update", score, wasPublished: existing.status === "PUBLISHED" };
}

export type MarkStage = "AWAITING_SIGN_OFF" | "SIGNED_OFF" | "PUBLISHED" | "WITHHELD";

/**
 * Where a mark is on its way to the student: a draft waits for exam-board sign-off (the
 * Registry), then for the academic to publish it. Withheld marks are the Registry's hold.
 */
export function markStage(mark: { status: MarkStatus; signedOffAt: Date | null }): MarkStage {
  if (mark.status !== "DRAFT") return mark.status;
  return mark.signedOffAt ? "SIGNED_OFF" : "AWAITING_SIGN_OFF";
}

/** The Registry can withhold marks before or after the academic publishes them. */
export const WITHHOLD_FROM: readonly MarkStatus[] = ["DRAFT", "PUBLISHED"];

/**
 * Published results are hidden from a student with overdue fees, unless the Registry
 * has waived that for them. Worked out on every read, so paying shows them at once.
 */
export function feeHoldApplies(isOverdue: boolean, waivedAt: Date | null): boolean {
  return isOverdue && waivedAt === null;
}
