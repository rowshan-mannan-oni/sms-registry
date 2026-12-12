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

export type ModuleResult =
  | { complete: true; mark: number; classification: Classification }
  /** `released`: how much of the module's weight already has a mark that counts. */
  | { complete: false; released: number };

/**
 * A module mark is the weighted average of its assessments' marks, rounded to a whole
 * number (69.5 → 70). It exists only once the weights add up to exactly 100% and every
 * assessment has a mark that counts; until then the module is in progress.
 */
export function moduleResult(
  parts: { weight: number | null; score: number | null }[],
): ModuleResult {
  const total = parts.reduce((sum, p) => sum + (p.weight ?? 0), 0);
  const released = parts.reduce((sum, p) => sum + (p.score === null ? 0 : (p.weight ?? 0)), 0);
  if (total !== 100 || parts.some((p) => p.weight === null || p.score === null)) {
    return { complete: false, released };
  }
  const mark = Math.round(parts.reduce((sum, p) => sum + p.weight! * p.score!, 0) / 100);
  return { complete: true, mark, classification: classify(mark) };
}

export type DegreeResult = {
  mark: number;
  classification: Classification;
  /** Credits of the completed modules the mark is based on, out of the programme's total. */
  credits: number;
  totalCredits: number;
  /** Completed modules under the pass mark: the degree is a Fail while any remain. */
  failed: string[];
};

/**
 * The credit-weighted average of the completed modules, rounded. Every module must be
 * passed, so a failed one makes the result a Fail whatever the average. Until every
 * module is complete, it's provisional (`credits < totalCredits`). Null if none is.
 */
export function degreeResult(
  modules: { code: string; credits: number; result: ModuleResult }[],
): DegreeResult | null {
  const done = modules.flatMap((m) => (m.result.complete ? [{ ...m, ...m.result }] : []));
  if (done.length === 0) return null;
  const credits = done.reduce((sum, m) => sum + m.credits, 0);
  const mark = Math.round(done.reduce((sum, m) => sum + m.credits * m.mark, 0) / credits);
  const failed = done.filter((m) => m.classification === "FAIL").map((m) => m.code);
  return {
    mark,
    classification: failed.length > 0 ? "FAIL" : classify(mark),
    credits,
    totalCredits: modules.reduce((sum, m) => sum + m.credits, 0),
    failed,
  };
}
