// Every business constant lives here, so a policy change is a one-line edit.

export const LOCALE = "en-GB";
export const TIMEZONE = "Europe/London";
export const CURRENCY = "GBP";

/** Student IDs look like SMS-2026-0001 (prefix, intake year, sequence). */
export const STUDENT_NUMBER_PREFIX = "SMS";

/** Classification bands from the brief. Order matters: highest first. */
export const GRADE_BANDS = [
  { classification: "DISTINCTION", min: 70 },
  { classification: "MERIT", min: 60 },
  { classification: "PASS", min: 40 },
  { classification: "FAIL", min: 0 },
] as const;

export const MIN_SCORE = 0;
export const MAX_SCORE = 100;

/** Plausible age range at enrolment (UK HE: 16+ is rare but possible). */
export const MIN_ENROLMENT_AGE = 16;
export const MAX_ENROLMENT_AGE = 100;

/** Rows per page in staff lists and logs. */
export const PAGE_SIZE = 20;

/** Items a dashboard list shows before "Show all". */
export const DASHBOARD_LIST_SIZE = 10;

/** How long a sign-in lasts before the user must sign in again. */
export const SESSION_LIFETIME_DAYS = 7;

// Months are 0-based, as in JavaScript Dates (0 = January).

/** UK academic sessions start in September. */
export const SESSION_START_MONTH = 8;

/** Tuition for a session falls due on 1 October of its first year... */
export const TUITION_DUE_MONTH = 9;
export const TUITION_DUE_DAY = 1;
/** ...but a late enroller always gets at least this many days to pay. */
export const LATE_ENROLMENT_PAYMENT_DAYS = 30;

/** Largest single payment or charge staff can enter (£100,000), to catch typos. */
export const MAX_AMOUNT_PENCE = 10_000_000;

/** Upload limit. Vercel refuses request bodies over 4.5 MB, so files stay under that. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Coursework file types: extension → the MIME type we store and serve. */
export const SUBMISSION_FILE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;
