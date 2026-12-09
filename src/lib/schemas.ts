// Zod building blocks shared by several features' input schemas.

import { z } from "zod";
import { dateOnly } from "./dates";

/** A YYYY-MM-DD calendar date that really exists (no 30 February). */
export function calendarDate(emptyMessage: string) {
  return z
    .string()
    .min(1, { error: emptyMessage, abort: true })
    .refine(
      (value) => {
        try {
          dateOnly(value);
          return true;
        } catch {
          return false;
        }
      },
      { error: "Enter a real date." },
    );
}
