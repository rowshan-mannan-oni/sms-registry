// Demo data for the Registry. Run with `npm run db:seed` (safe to re-run: it wipes first).
//
// Every date is relative to today, so each edge case below stays true whenever
// the seed is run: overdue fees stay overdue, open assessments stay open.
//
// Every account (staff and students) uses DEMO_PASSWORD, listed in the README.
// Submission files are small placeholder PDFs written to ./uploads (or to Vercel Blob when
// BLOB_READ_WRITE_TOKEN is set, as when seeding the deployed site).

import "dotenv/config";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import type {
  AssessmentStatus,
  EnrolmentStatus,
  FeeChargeType,
  FeeStatus,
  MarkStatus,
  PaymentMethod,
  WithholdReason,
} from "@/generated/prisma/enums";
import { isLate } from "@/features/assessments/rules";
import { DEMO_PASSWORD } from "@/features/auth/demo";
import { hashPassword } from "@/features/auth/password";
import { summariseAccount, tuitionDescription, tuitionFeePence } from "@/features/fees/rules";
import { classify } from "@/features/results/rules";
import { allocateStudentNumber } from "@/features/students/service";
import { academicYearFor, formatAcademicYear, sessionStartYear } from "@/features/students/rules";
import { SUBMISSION_FILE_TYPES } from "@/lib/config";
import { db } from "@/lib/db";
import { addDays, dateOnly, fromLondonDateTime, todayInLondon } from "@/lib/dates";
import { saveFile } from "@/lib/storage";

const today = todayInLondon();
const day = (offset: number) => addDays(today, offset);
/** A deadline at 12:00 UK time, `offset` days from today. */
const deadline = (offset: number) =>
  fromLondonDateTime(`${day(offset).toISOString().slice(0, 10)}T12:00`)!;
/** Office hours, 10:30 UTC, for things staff did `offset` days from today. */
const officeHours = (offset: number) => new Date(day(offset).getTime() + 10.5 * 60 * 60 * 1000);

const currentSession = academicYearFor(today);
const thisYear = sessionStartYear(currentSession);
const previousSession = formatAcademicYear(thisYear - 1);

// ─── Reference data ─────────────────────────────────────────────────────────

const programmes = [
  {
    code: "BSC-CS",
    name: "BSc (Hons) Computer Science",
    durationYears: 3,
    homeFeePence: 953_500,
    internationalFeePence: 1_950_000,
  },
  {
    code: "MSC-DS",
    name: "MSc Data Science",
    durationYears: 1,
    homeFeePence: 1_200_000,
    internationalFeePence: 2_450_000,
  },
  {
    code: "BA-BM",
    name: "BA (Hons) Business Management",
    durationYears: 3,
    homeFeePence: 953_500,
    internationalFeePence: 1_780_000,
  },
  {
    code: "MSC-SE",
    name: "MSc Software Engineering",
    durationYears: 1,
    homeFeePence: 1_150_000,
    internationalFeePence: 2_300_000,
  },
] as const;

type ProgrammeCode = (typeof programmes)[number]["code"];

const modules = [
  { code: "CS4001", title: "Programming Fundamentals", programme: "BSC-CS", credits: 30 },
  { code: "CS4002", title: "Database Systems", programme: "BSC-CS", credits: 15 },
  { code: "DS7001", title: "Machine Learning", programme: "MSC-DS", credits: 60 },
  { code: "DS7002", title: "Data Ethics and Governance", programme: "MSC-DS", credits: 15 },
  { code: "BM4001", title: "Principles of Management", programme: "BA-BM", credits: 15 },
  // Finished last session: every assessment marked, so its graduate has a full degree result.
  { code: "SE7001", title: "Software Architecture", programme: "MSC-SE", credits: 30 },
  { code: "SE7002", title: "Secure Software Development", programme: "MSC-SE", credits: 30 },
  { code: "SE7003", title: "Dissertation", programme: "MSC-SE", credits: 60 },
] as const;

type ModuleCode = (typeof modules)[number]["code"];

const assessments = {
  csPortfolio: {
    module: "CS4001",
    weight: 40,
    title: "Coursework 1: Algorithms Portfolio",
    deadline: -40,
    status: "CLOSED",
  },
  csSqlTest: {
    module: "CS4002",
    weight: 30,
    title: "SQL Practical Test",
    deadline: -25,
    status: "CLOSED",
  },
  csProject: {
    module: "CS4001",
    weight: 60,
    title: "Coursework 2: Software Project",
    deadline: -2,
    status: "OPEN",
  }, // past deadline, still accepting late work
  csReport: {
    module: "CS4002",
    weight: 40,
    title: "Database Design Report",
    deadline: 14,
    status: "OPEN",
  },
  dsProposal: {
    module: "DS7001",
    weight: 20,
    title: "Research Project Proposal",
    deadline: -30,
    status: "CLOSED",
  },
  dsEssay: {
    module: "DS7002",
    weight: 100,
    title: "Ethics Case Study Essay",
    deadline: 7,
    status: "OPEN",
  },
  dsDissertation: {
    module: "DS7001",
    weight: 80,
    title: `Dissertation (${previousSession})`,
    deadline: -200,
    status: "CLOSED",
  },
  bmCaseStudy: {
    module: "BM4001",
    weight: 100,
    title: "Case Study Analysis",
    deadline: -20,
    status: "CLOSED",
  },
  // Still being written: students on BSc CS can't see it.
  csQuery: {
    module: "CS4002",
    weight: 30,
    title: "Coursework 3: Query Optimisation",
    deadline: 35,
    status: "DRAFT",
  },
  // MSc Software Engineering, last session: all closed, weights add up to 100% per module.
  seArchReport: {
    module: "SE7001",
    weight: 50,
    title: `Architecture Design Report (${previousSession})`,
    deadline: -330,
    status: "CLOSED",
  },
  seArchExam: {
    module: "SE7001",
    weight: 50,
    title: `Architecture Written Exam (${previousSession})`,
    deadline: -300,
    status: "CLOSED",
  },
  seSecureProject: {
    module: "SE7002",
    weight: 100,
    title: `Secure Web Application Project (${previousSession})`,
    deadline: -270,
    status: "CLOSED",
  },
  seDissertation: {
    module: "SE7003",
    weight: 100,
    title: `Dissertation (${previousSession})`,
    deadline: -150,
    status: "CLOSED",
  },
} satisfies Record<
  string,
  { module: ModuleCode; title: string; deadline: number; status: AssessmentStatus; weight: number }
>;

type AssessmentKey = keyof typeof assessments;

/** Briefs for the assessments students are working on now; the rest stay short. */
const briefs: Partial<Record<AssessmentKey, { text: string; files?: string[]; updated?: number }>> =
  {
    csReport: {
      text: `Design a relational database for a small lending library and justify your design in a written report.

## What to include
Your report should include:
- an **entity-relationship diagram** with every entity, attribute and relationship
- the tables in **third normal form**, with primary and foreign keys
- three SQL queries the library would run every day, with their results
- a short reflection (about 300 words) on what you would change for *10,000 members*

## Length and format
Length: **2,000 words**, excluding the diagram, SQL and references. Use Harvard referencing.

Submit **one PDF or Word file**. The marking criteria are in the file below.

Further reading: https://www.postgresql.org/docs/current/ddl.html`,
      files: ["Database Design Report - brief.pdf", "Marking criteria.pdf"],
      updated: -2,
    },
    dsEssay: {
      text: `Choose one of the three case studies in the attached pack and write an essay on the ethical questions it raises for data scientists.

1. Describe the case and who is affected.
2. Analyse it using at least two ethical frameworks from the module.
3. Recommend what the organisation should have done, and why.

Length: 2,500 words. Remember to anonymise any personal data you quote.`,
      files: ["Case study pack.pdf"],
    },
    csProject: {
      text: `Build a small web application in a team of three and submit the individual report.

The report should cover your contribution, the testing you did and what you learned. Late work is accepted until the module leader closes the assessment, and is marked late.`,
    },
    csQuery: {
      text: `Draft: take the queries from Coursework 2 and make them faster.

- measure each query with EXPLAIN ANALYZE
- add indexes and explain the trade-offs`,
    },
  };

// ─── Students: each one demonstrates a specific Registry situation ──────────

type SeedStudent = {
  fullName: string;
  dateOfBirth: string;
  programme: ProgrammeCode;
  feeStatus: FeeStatus;
  intakeYear: number;
  academicYear: string;
  enrolledDaysAgo: number;
  /** Status changes after the initial enrolment. */
  history?: { to: EnrolmentStatus; daysAgo: number; reason?: string }[];
  /** Tuition for each session listed, due `dueIn` days from today. */
  tuition: { academicYear: string; dueIn: number }[];
  adjustments?: { amountPence: number; description: string }[];
  payments?: {
    amountPence: number;
    daysAgo: number;
    reference: string;
    method: PaymentMethod;
    note?: string;
    voidReason?: string;
  }[];
  marks?: {
    assessment: AssessmentKey;
    score: number;
    status: MarkStatus;
    withheld?: WithholdReason;
    /** A draft the exam board has signed off (published marks always are). */
    signedOff?: boolean;
    /** The score first entered, before the academic corrected it (shown in its history). */
    changedFrom?: number;
  }[];
};

const students: SeedStudent[] = [
  // Previous intake ───────────────────────────────────────────────────────────
  {
    // Completed last session, paid by sponsor, final mark published.
    fullName: "Daniel Okafor",
    dateOfBirth: "1998-04-22",
    programme: "MSC-DS",
    feeStatus: "INTERNATIONAL",
    intakeYear: thisYear - 1,
    academicYear: previousSession,
    enrolledDaysAgo: 460,
    history: [{ to: "COMPLETED", daysAgo: 100 }],
    tuition: [{ academicYear: previousSession, dueIn: -430 }],
    payments: [
      { amountPence: 1_225_000, daysAgo: 440, reference: "SPN-24-0193", method: "SPONSOR" },
      { amountPence: 1_225_000, daysAgo: 300, reference: "SPN-24-0388", method: "SPONSOR" },
    ],
    marks: [{ assessment: "dsDissertation", score: 70, status: "PUBLISHED" }],
  },
  {
    // Graduate: completed last session, paid in full, every mark published. Full degree
    // result from all 120 credits: modules 70, 75, 78 → 75, Distinction.
    fullName: "Hannah Brooks",
    dateOfBirth: "1999-10-05",
    programme: "MSC-SE",
    feeStatus: "HOME",
    intakeYear: thisYear - 1,
    academicYear: previousSession,
    enrolledDaysAgo: 450,
    history: [{ to: "COMPLETED", daysAgo: 90 }],
    tuition: [{ academicYear: previousSession, dueIn: -420 }],
    payments: [
      { amountPence: 1_150_000, daysAgo: 410, reference: "SLC-PG-560219", method: "STUDENT_LOAN" },
    ],
    marks: [
      { assessment: "seArchReport", score: 72, status: "PUBLISHED" },
      { assessment: "seArchExam", score: 68, status: "PUBLISHED", changedFrom: 66 },
      { assessment: "seSecureProject", score: 75, status: "PUBLISHED" },
      { assessment: "seDissertation", score: 78, status: "PUBLISHED" },
    ],
  },
  {
    // Second-year student: two sessions of tuition, both paid. Results published.
    fullName: "Amelia Clarke",
    dateOfBirth: "2006-02-11",
    programme: "BSC-CS",
    feeStatus: "HOME",
    intakeYear: thisYear - 1,
    academicYear: currentSession,
    enrolledDaysAgo: 460,
    tuition: [
      { academicYear: previousSession, dueIn: -430 },
      { academicYear: currentSession, dueIn: -68 },
    ],
    payments: [
      { amountPence: 953_500, daysAgo: 420, reference: "SLC-7731042", method: "STUDENT_LOAN" },
      { amountPence: 953_500, daysAgo: 60, reference: "SLC-7731988", method: "STUDENT_LOAN" },
    ],
    marks: [
      { assessment: "csPortfolio", score: 74, status: "PUBLISHED" },
      { assessment: "csSqlTest", score: 65, status: "PUBLISHED" },
    ],
  },

  // This year's intake ────────────────────────────────────────────────────────
  {
    // Overdue: paid less than a third. Marks published, but hidden from him by the fee hold.
    fullName: "Oliver Bennett",
    dateOfBirth: "2007-09-30",
    programme: "BSC-CS",
    feeStatus: "INTERNATIONAL",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [{ amountPence: 600_000, daysAgo: 80, reference: "CARD-44817", method: "CARD" }],
    marks: [
      { assessment: "csPortfolio", score: 58, status: "PUBLISHED" },
      { assessment: "csSqlTest", score: 61, status: "PUBLISHED" },
    ],
  },
  {
    // Paid in two instalments, fully settled. Mark entered but still a draft (69: top of Merit).
    fullName: "Priya Sharma",
    dateOfBirth: "2001-12-03",
    programme: "MSC-DS",
    feeStatus: "INTERNATIONAL",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 100,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      { amountPence: 1_225_000, daysAgo: 90, reference: "BACS-310552", method: "BANK_TRANSFER" },
      { amountPence: 1_225_000, daysAgo: 20, reference: "BACS-318874", method: "BANK_TRANSFER" },
    ],
    // Signed off by the exam board, so the academic can publish it.
    marks: [{ assessment: "dsProposal", score: 69, status: "DRAFT", signedOff: true }],
  },
  {
    // Overpaid by mistake: account in credit. One pass, one fail published.
    fullName: "James O'Connor",
    dateOfBirth: "2007-06-17",
    programme: "BSC-CS",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      { amountPence: 953_500, daysAgo: 65, reference: "SLC-7740211", method: "STUDENT_LOAN" },
      {
        amountPence: 50_000,
        daysAgo: 64,
        reference: "CARD-45120",
        method: "CARD",
        note: "Paid towards fees already covered by Student Finance. Refund requested.",
      },
    ],
    marks: [
      { assessment: "csPortfolio", score: 45, status: "PUBLISHED" },
      { assessment: "csSqlTest", score: 32, status: "PUBLISHED" },
    ],
  },
  {
    // Card payment reversed (chargeback) and voided, so the full fee is overdue again.
    // Marks on the 39/40 boundary, still draft.
    fullName: "Sophie Turner",
    dateOfBirth: "2007-01-25",
    programme: "BSC-CS",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      {
        amountPence: 953_500,
        daysAgo: 70,
        reference: "CARD-44390",
        method: "CARD",
        voidReason: "Card payment reversed by the bank (chargeback).",
      },
    ],
    marks: [
      { assessment: "csPortfolio", score: 40, status: "DRAFT" },
      { assessment: "csSqlTest", score: 39, status: "DRAFT", changedFrom: 41 },
    ],
  },
  {
    // Fully paid, but results withheld pending mitigating circumstances.
    fullName: "Grace Liu",
    dateOfBirth: "2000-08-09",
    programme: "MSC-DS",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 100,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      { amountPence: 1_200_000, daysAgo: 85, reference: "BACS-311409", method: "BANK_TRANSFER" },
    ],
    marks: [
      {
        assessment: "dsProposal",
        score: 55,
        status: "WITHHELD",
        withheld: "PENDING_MITIGATING_CIRCUMSTANCES",
      },
    ],
  },
  {
    // Enrolled late: owes the full fee, but it is not due yet, so NOT overdue.
    fullName: "Fatima Hussain",
    dateOfBirth: "2002-05-14",
    programme: "MSC-DS",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 10,
    tuition: [{ academicYear: currentSession, dueIn: 20 }],
  },
  {
    // Scholarship (negative adjustment) plus payment of the remainder. Merit on the 60 boundary.
    fullName: "Mohammed Ali",
    dateOfBirth: "2007-03-02",
    programme: "BA-BM",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    adjustments: [{ amountPence: -200_000, description: "Academic Excellence Scholarship" }],
    payments: [
      { amountPence: 753_500, daysAgo: 70, reference: "BACS-309981", method: "BANK_TRANSFER" },
    ],
    marks: [{ assessment: "bmCaseStudy", score: 60, status: "PUBLISHED" }],
  },
  {
    // Deferred with a reason; tuition waived by adjustment, so nothing owed.
    fullName: "Thomas Wright",
    dateOfBirth: "2006-11-19",
    programme: "BA-BM",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    history: [
      { to: "DEFERRED", daysAgo: 50, reason: "Medical grounds; intends to resume next September." },
    ],
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    adjustments: [{ amountPence: -953_500, description: "Tuition waived on deferral" }],
  },
  {
    // Withdrawn, but the debt doesn't disappear: still flagged as overdue.
    fullName: "Chloe Evans",
    dateOfBirth: "2005-07-07",
    programme: "BA-BM",
    feeStatus: "INTERNATIONAL",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    history: [{ to: "WITHDRAWN", daysAgo: 45, reason: "Withdrew for personal financial reasons." }],
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      { amountPence: 445_000, daysAgo: 75, reference: "BACS-310007", method: "BANK_TRANSFER" },
    ],
  },
  {
    // Ordinary enrolled student, fully paid, no marks yet.
    fullName: "Ethan Patel",
    dateOfBirth: "2007-10-28",
    programme: "BA-BM",
    feeStatus: "HOME",
    intakeYear: thisYear,
    academicYear: currentSession,
    enrolledDaysAgo: 95,
    tuition: [{ academicYear: currentSession, dueIn: -68 }],
    payments: [
      { amountPence: 953_500, daysAgo: 66, reference: "SLC-7741630", method: "STUDENT_LOAN" },
    ],
  },
];

// ─── Submissions ────────────────────────────────────────────────────────────
// `hours` is relative to the deadline: negative = on time, positive = late.
// Software Project (deadline 2 days ago, still open): Amelia on time on her 2nd
// version, Sophie late, Oliver and James missing. Database Design Report (due in
// 14 days): Amelia early. Ethics Essay (due in 7 days): nobody yet, so Fatima can try.

type SeedSubmission = { assessment: AssessmentKey; hours: number; attempts?: number; file: string };

const submissions: Record<string, SeedSubmission[]> = {
  "Daniel Okafor": [{ assessment: "dsDissertation", hours: -30, file: "Dissertation_final.pdf" }],
  "Hannah Brooks": [
    { assessment: "seArchReport", hours: -40, file: "Architecture report - H Brooks.pdf" },
    { assessment: "seArchExam", hours: -2, file: "Exam script.pdf" },
    { assessment: "seSecureProject", hours: -5, attempts: 2, file: "Secure app report v2.pdf" },
    { assessment: "seDissertation", hours: -72, file: "Brooks_dissertation_final.pdf" },
  ],
  "Amelia Clarke": [
    { assessment: "csPortfolio", hours: -50, file: "Algorithms portfolio.pdf" },
    { assessment: "csSqlTest", hours: -1, file: "sql-practical.pdf" },
    { assessment: "csProject", hours: -20, attempts: 2, file: "Software project v2.pdf" },
    { assessment: "csReport", hours: -24 * 10, file: "Database design draft.pdf" },
  ],
  "Oliver Bennett": [
    { assessment: "csPortfolio", hours: -3, file: "portfolio.pdf" },
    { assessment: "csSqlTest", hours: -0.5, file: "SQL test.pdf" },
  ],
  "James O'Connor": [
    { assessment: "csPortfolio", hours: -26, file: "OConnor_portfolio.pdf" },
    { assessment: "csSqlTest", hours: 5, file: "OConnor_sql.pdf" },
  ],
  "Sophie Turner": [
    { assessment: "csPortfolio", hours: -2, file: "Portfolio - Sophie Turner.pdf" },
    { assessment: "csSqlTest", hours: -4, file: "sql_answers.pdf" },
    { assessment: "csProject", hours: 20, file: "Project (late).pdf" },
  ],
  "Priya Sharma": [{ assessment: "dsProposal", hours: -6, file: "Research proposal.pdf" }],
  "Grace Liu": [{ assessment: "dsProposal", hours: -48, file: "Proposal_GraceLiu.pdf" }],
  "Mohammed Ali": [{ assessment: "bmCaseStudy", hours: -12, file: "Case study.pdf" }],
};

// ─── Extensions ─────────────────────────────────────────────────────────────
// James missed the Software Project deadline (2 days ago); his tutor gave him until 5
// days from now, so he can still hand in without a late flag. Days are from today.

const extensions: Record<string, { assessment: AssessmentKey; days: number; reason?: string }[]> = {
  "James O'Connor": [
    { assessment: "csProject", days: 5, reason: "Medical note: flu, off for a week." },
  ],
};

/** A real one-page PDF (it opens in any viewer) saying what it stands in for. */
function placeholderPdf(line1: string, line2: string): Uint8Array {
  const text = (s: string) => s.replace(/[^\x20-\x7e]/g, "?").replace(/[()\\]/g, "");
  const stream = `BT /F1 16 Tf 72 760 Td (${text(line1)}) Tj 0 -24 Td (${text(line2)}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

// ─── Logins ──────────────────────────────────────────────────────────────────

// The first is the Registry officer who made every seeded status change and payment.
const staff = [
  { name: "Sarah Mitchell", email: "registry@uni.example", role: "REGISTRY" },
  { name: "Dr Helen Carter", email: "academic@uni.example", role: "ACADEMIC" },
] as const;

// ─── Seeding ────────────────────────────────────────────────────────────────

/**
 * Days from today a mark was entered. This session's: 8 days ago (the notifications below
 * match). Last session's: two weeks after the deadline, so they predate the student completing.
 */
function markedOn(assessment: AssessmentKey): number {
  const due = assessments[assessment].deadline;
  return due < -100 ? due + 14 : -8;
}

function emailFor(fullName: string): string {
  return `${fullName
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .replace(/ /g, ".")}@uni.example`;
}

async function main() {
  // shortcut: clears the local uploads folder only; re-seeding a deployed site leaves the old
  // blobs in the store (unreferenced, harmless for a demo). Clear the store if it ever matters.
  await rm("uploads/submissions", { recursive: true, force: true });
  await rm("uploads/briefs", { recursive: true, force: true });
  await db.$transaction(
    async (tx) => {
      // Children before parents: foreign keys use ON DELETE RESTRICT. Mark history refuses
      // DELETE (append-only trigger), so the demo reset empties it with TRUNCATE.
      await tx.$executeRaw`TRUNCATE "MarkEvent"`;
      await tx.notification.deleteMany();
      await tx.session.deleteMany();
      await tx.accountEvent.deleteMany();
      // These point at both students and staff users (marks: who entered and released them).
      await tx.statusChange.deleteMany();
      await tx.payment.deleteMany();
      await tx.feeCharge.deleteMany();
      await tx.mark.deleteMany();
      await tx.extension.deleteMany();
      await tx.assessmentComment.deleteMany();
      await tx.assessment.updateMany({ data: { deadlineMovedAt: null, deadlineMovedById: null } });
      await tx.student.updateMany({ data: { feeHoldWaivedAt: null, feeHoldWaivedById: null } });
      await tx.module.updateMany({ data: { createdById: null } });
      await tx.moduleTutor.deleteMany();
      await tx.user.deleteMany();
      await tx.submission.deleteMany();
      await tx.assessmentAttachment.deleteMany();
      await tx.assessment.deleteMany();
      await tx.student.deleteMany();
      await tx.studentNumberCounter.deleteMany();
      await tx.module.deleteMany();
      await tx.programme.deleteMany();

      const staffIds: string[] = [];
      for (const s of staff) {
        // Registry accounts come from the setup script (no actor); Registry creates academics.
        const user = await tx.user.create({
          data: {
            ...s,
            passwordHash: await hashPassword(DEMO_PASSWORD),
            accountEvents: {
              create: { action: "CREATED", actorId: s.role === "ACADEMIC" ? staffIds[0] : null },
            },
          },
        });
        staffIds.push(user.id);
      }
      // The Registry officer made every seeded status change.
      const changedById = staffIds[0];

      const programmeIds = new Map<ProgrammeCode, string>();
      for (const p of programmes) {
        const created = await tx.programme.create({ data: p });
        programmeIds.set(p.code, created.id);
      }

      const moduleIds = new Map<ModuleCode, string>();
      for (const m of modules) {
        const created = await tx.module.create({
          data: {
            code: m.code,
            title: m.title,
            credits: m.credits,
            programmeId: programmeIds.get(m.programme)!,
            // Added by the Registry officer before the session started.
            createdAt: officeHours(-120),
            createdById: changedById,
          },
        });
        moduleIds.set(m.code, created.id);
      }
      // The Registry assigned the academic to Computer Science and Data Science. Business
      // Management has no tutor yet, so its assessments are hidden from them.
      await tx.moduleTutor.createMany({
        data: modules
          .filter((m) => m.programme !== "BA-BM")
          .map((m) => ({
            moduleId: moduleIds.get(m.code)!,
            userId: staffIds[1],
            assignedById: changedById,
          })),
      });

      const assessmentIds = new Map<AssessmentKey, string>();
      for (const [key, a] of Object.entries(assessments) as [
        AssessmentKey,
        (typeof assessments)[AssessmentKey],
      ][]) {
        const brief = briefs[key];
        const published = a.status !== "DRAFT";
        const created = await tx.assessment.create({
          data: {
            title: a.title,
            moduleId: moduleIds.get(a.module)!,
            deadline: deadline(a.deadline),
            status: a.status,
            weight: a.weight,
            instructions: brief?.text ?? "",
            // Published four weeks before the deadline; drafts never.
            publishedAt: published ? officeHours(a.deadline - 28) : null,
            briefUpdatedAt: brief?.updated ? officeHours(brief.updated) : null,
            // The Ethics Essay's deadline was moved later three days ago, by the academic.
            ...(key === "dsEssay" && {
              deadlineMovedAt: officeHours(-3),
              deadlineMovedById: staffIds[1],
            }),
          },
        });
        assessmentIds.set(key, created.id);
        for (const fileName of brief?.files ?? []) {
          const bytes = placeholderPdf(a.title, fileName);
          const storageKey = `briefs/${created.id}/${randomUUID()}.pdf`;
          await saveFile(storageKey, bytes);
          await tx.assessmentAttachment.create({
            data: {
              assessmentId: created.id,
              fileName,
              storageKey,
              mimeType: SUBMISSION_FILE_TYPES.pdf,
              sizeBytes: bytes.length,
            },
          });
        }
      }

      // Oldest intake first, so student numbers follow enrolment order.
      for (const s of students.toSorted((a, b) => a.intakeYear - b.intakeYear)) {
        const programme = programmes.find((p) => p.code === s.programme)!;
        const enrolledAt = day(-s.enrolledDaysAgo);
        const finalStatus = s.history?.at(-1)?.to ?? "ENROLLED";

        const statusChanges = [
          {
            fromStatus: null,
            toStatus: "ENROLLED" as EnrolmentStatus,
            changedAt: officeHours(-s.enrolledDaysAgo),
            changedById,
          },
          ...(s.history ?? []).map((h, i, all) => ({
            fromStatus: (i === 0 ? "ENROLLED" : all[i - 1].to) as EnrolmentStatus,
            toStatus: h.to,
            reason: h.reason,
            changedAt: officeHours(-h.daysAgo),
            changedById,
          })),
        ];

        const charges = [
          ...s.tuition.map((t) => ({
            type: "TUITION" as FeeChargeType,
            academicYear: t.academicYear,
            description: tuitionDescription(t.academicYear, s.feeStatus),
            amountPence: tuitionFeePence(programme, s.feeStatus),
            dueDate: day(t.dueIn),
          })),
          ...(s.adjustments ?? []).map((a) => ({
            type: "ADJUSTMENT" as FeeChargeType,
            academicYear: s.academicYear,
            description: a.description,
            amountPence: a.amountPence,
            dueDate: day(s.tuition.at(-1)!.dueIn),
            createdById: changedById,
          })),
        ];

        const email = emailFor(s.fullName);
        const student = await tx.student.create({
          data: {
            studentNumber: await allocateStudentNumber(tx, s.intakeYear),
            fullName: s.fullName,
            email,
            dateOfBirth: dateOnly(s.dateOfBirth),
            programmeId: programmeIds.get(s.programme)!,
            academicYear: s.academicYear,
            feeStatus: s.feeStatus,
            status: finalStatus,
            createdAt: enrolledAt,
            user: {
              create: {
                email,
                role: "STUDENT",
                passwordHash: await hashPassword(DEMO_PASSWORD),
                accountEvents: {
                  create: { action: "CREATED", actorId: changedById, at: enrolledAt },
                },
              },
            },
            statusChanges: { create: statusChanges },
            feeCharges: { create: charges },
            payments: {
              create: (s.payments ?? []).map((p) => ({
                amountPence: p.amountPence,
                paidOn: day(-p.daysAgo),
                reference: p.reference,
                method: p.method,
                note: p.note,
                recordedAt: day(-p.daysAgo),
                recordedById: changedById,
                voidedAt: p.voidReason ? day(-p.daysAgo + 14) : null,
                voidReason: p.voidReason,
                voidedById: p.voidReason ? changedById : null,
              })),
            },
            marks: {
              create: (s.marks ?? []).map((m) => ({
                assessmentId: assessmentIds.get(m.assessment)!,
                score: m.score,
                status: m.status,
                withheldReason: m.withheld,
                // Withheld marks had been published first.
                publishedAt: m.status === "DRAFT" ? null : officeHours(markedOn(m.assessment) + 3),
                // The academic marked and published it; the Registry officer withheld it.
                enteredById: staffIds[1],
                decidedById: { DRAFT: null, PUBLISHED: staffIds[1], WITHHELD: changedById }[
                  m.status
                ],
                // The exam board met the day before publishing; the Registry recorded it.
                ...((m.status !== "DRAFT" || m.signedOff) && {
                  signedOffAt: officeHours(markedOn(m.assessment) + 2),
                  signedOffById: changedById,
                  boardDate: day(markedOn(m.assessment) + 2),
                }),
              })),
            },
          },
        });

        for (const sub of submissions[s.fullName] ?? []) {
          const assessmentId = assessmentIds.get(sub.assessment)!;
          const due = deadline(assessments[sub.assessment].deadline);
          const submittedAt = new Date(due.getTime() + sub.hours * 60 * 60 * 1000);
          const bytes = placeholderPdf(
            assessments[sub.assessment].title,
            `${s.fullName}, ${sub.file}`,
          );
          const storageKey = `submissions/${assessmentId}/${student.id}/${randomUUID()}.pdf`;
          await saveFile(storageKey, bytes);
          await tx.submission.create({
            data: {
              studentId: student.id,
              assessmentId,
              fileName: sub.file,
              storageKey,
              mimeType: SUBMISSION_FILE_TYPES.pdf,
              sizeBytes: bytes.length,
              submittedAt,
              isLate: isLate(submittedAt, due),
              attemptCount: sub.attempts ?? 1,
            },
          });
        }

        // Each mark's history, matching how it got to its state.
        for (const m of s.marks ?? []) {
          const key = { studentId: student.id, assessmentId: assessmentIds.get(m.assessment)! };
          const entered = m.changedFrom ?? m.score;
          const t = markedOn(m.assessment);
          await tx.markEvent.createMany({
            data: [
              {
                ...key,
                action: "ENTERED",
                toScore: entered,
                actorId: staffIds[1],
                at: officeHours(t),
              },
              ...(m.changedFrom !== undefined
                ? [
                    {
                      ...key,
                      action: "CHANGED" as const,
                      fromScore: entered,
                      toScore: m.score,
                      actorId: staffIds[1],
                      at: officeHours(t + 1),
                    },
                  ]
                : []),
              ...(m.status !== "DRAFT" || m.signedOff
                ? [
                    {
                      ...key,
                      action: "SIGNED_OFF" as const,
                      boardDate: day(t + 2),
                      actorId: changedById,
                      at: officeHours(t + 2),
                    },
                  ]
                : []),
              ...(m.status !== "DRAFT"
                ? [
                    {
                      ...key,
                      action: "PUBLISHED" as const,
                      actorId: staffIds[1],
                      at: officeHours(t + 3),
                    },
                  ]
                : []),
              ...(m.status === "WITHHELD"
                ? [
                    {
                      ...key,
                      action: "WITHHELD" as const,
                      withheldReason: m.withheld!,
                      actorId: changedById,
                      at: officeHours(t + 5),
                    },
                  ]
                : []),
            ],
          });
        }

        for (const ext of extensions[s.fullName] ?? []) {
          await tx.extension.create({
            data: {
              studentId: student.id,
              assessmentId: assessmentIds.get(ext.assessment)!,
              deadline: deadline(ext.days),
              reason: ext.reason,
              grantedAt: officeHours(-1),
              grantedById: staffIds[1],
            },
          });
        }
      }

      // A question under the Database Design Report yesterday, answered by the tutor.
      const asker = await tx.user.findFirstOrThrow({
        where: { student: { fullName: "Amelia Clarke" } },
        select: { id: true },
      });
      const asked = officeHours(-1);
      await tx.assessmentComment.createMany({
        data: [
          {
            assessmentId: assessmentIds.get("csReport")!,
            authorId: asker.id,
            body: "Can the ER diagram be drawn by hand and scanned, or does it have to be made in a tool?",
            createdAt: asked,
          },
          {
            assessmentId: assessmentIds.get("csReport")!,
            authorId: staffIds[1],
            body: "A clear scan is fine. Make sure every label is readable, and put the diagram on its own page.",
            createdAt: new Date(asked.getTime() + 2 * 60 * 60 * 1000),
          },
        ],
      });

      // Notifications for what happened above, as the app would have written them. The
      // tutor's question and sign-off are unread; Amelia has seen the answer; James hasn't
      // opened his extension yet.
      const userOf = async (fullName: string) =>
        (await tx.user.findFirstOrThrow({ where: { student: { fullName } }, select: { id: true } }))
          .id;
      const answered = new Date(asked.getTime() + 2 * 60 * 60 * 1000);
      await tx.notification.createMany({
        data: [
          {
            userId: staffIds[1]!,
            kind: "COMMENT_QUESTION",
            assessmentId: assessmentIds.get("csReport")!,
            actorId: asker.id,
            createdAt: asked,
          },
          {
            userId: asker.id,
            kind: "COMMENT_REPLY",
            assessmentId: assessmentIds.get("csReport")!,
            actorId: staffIds[1]!,
            createdAt: answered,
            readAt: new Date(answered.getTime() + 30 * 60 * 1000),
          },
          {
            userId: staffIds[1]!,
            kind: "MARKS_SIGNED_OFF",
            assessmentId: assessmentIds.get("dsProposal")!,
            createdAt: officeHours(-6),
          },
          {
            userId: await userOf("James O'Connor"),
            kind: "EXTENSION_GRANTED",
            assessmentId: assessmentIds.get("csProject")!,
            createdAt: officeHours(-1),
          },
        ],
      });
    },
    // Generous: seeding the deployed site runs from a laptop to a remote database that may be
    // waking up, and uploads each placeholder PDF to Blob inside the transaction.
    { maxWait: 30_000, timeout: 300_000 },
  );

  await printSummary();
}

/** A table of what was seeded, so it's easy to check every edge case is present. */
async function printSummary() {
  const seeded = await db.student.findMany({
    orderBy: { studentNumber: "asc" },
    include: { programme: true, feeCharges: true, payments: true, marks: true, user: true },
  });

  console.table(
    seeded.map((s) => {
      const account = summariseAccount(s.feeCharges, s.payments, today);
      return {
        id: s.studentNumber,
        name: s.fullName,
        login: s.user?.email,
        programme: s.programme.code,
        fee: s.feeStatus,
        status: s.status,
        "balance £": (account.balancePence / 100).toFixed(2),
        overdue: account.isOverdue
          ? `£${(account.overduePence / 100).toFixed(2)} (${account.daysOverdue}d)`
          : "",
        marks: s.marks.map((m) => `${m.score} ${classify(m.score)[0]} ${m.status[0]}`).join(", "),
      };
    }),
  );
  console.log(`Staff login: ${staff.map((s) => s.email).join(", ")}`);
  console.log(`Password for every account: ${DEMO_PASSWORD}`);
  console.log(`Seeded for ${currentSession}, relative to ${today.toISOString().slice(0, 10)}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
