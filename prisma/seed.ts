// Demo data for the Registry. Run with `npm run db:seed` (safe to re-run: it wipes first).
//
// Every date is relative to today, so each edge case below stays true whenever
// the seed is run: overdue fees stay overdue, open assessments stay open.
//
// Every account (staff and students) uses DEMO_PASSWORD, listed in the README.
// Submissions (with files) are added in Phase 5.

import "dotenv/config";
import type {
  AssessmentStatus,
  EnrolmentStatus,
  FeeChargeType,
  FeeStatus,
  MarkStatus,
  PaymentMethod,
  WithholdReason,
} from "@/generated/prisma/enums";
import { DEMO_PASSWORD } from "@/features/auth/demo";
import { hashPassword } from "@/features/auth/password";
import { summariseAccount, tuitionDescription, tuitionFeePence } from "@/features/fees/rules";
import { classify } from "@/features/results/rules";
import { allocateStudentNumber } from "@/features/students/service";
import { academicYearFor, formatAcademicYear, sessionStartYear } from "@/features/students/rules";
import { db } from "@/lib/db";
import { addDays, dateOnly, todayInLondon } from "@/lib/dates";

const today = todayInLondon();
const day = (offset: number) => addDays(today, offset);
/** A deadline at 12:00 UTC, `offset` days from today. */
const deadline = (offset: number) => new Date(day(offset).getTime() + 12 * 60 * 60 * 1000);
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
] as const;

type ProgrammeCode = (typeof programmes)[number]["code"];

const modules = [
  { code: "CS4001", title: "Programming Fundamentals", programme: "BSC-CS" },
  { code: "CS4002", title: "Database Systems", programme: "BSC-CS" },
  { code: "DS7001", title: "Machine Learning", programme: "MSC-DS" },
  { code: "DS7002", title: "Data Ethics and Governance", programme: "MSC-DS" },
  { code: "BM4001", title: "Principles of Management", programme: "BA-BM" },
] as const;

type ModuleCode = (typeof modules)[number]["code"];

const assessments = {
  csPortfolio: {
    module: "CS4001",
    title: "Coursework 1: Algorithms Portfolio",
    deadline: -40,
    status: "CLOSED",
  },
  csSqlTest: { module: "CS4002", title: "SQL Practical Test", deadline: -25, status: "CLOSED" },
  csProject: {
    module: "CS4001",
    title: "Coursework 2: Software Project",
    deadline: -2,
    status: "OPEN",
  }, // past deadline, still accepting late work
  csReport: { module: "CS4002", title: "Database Design Report", deadline: 14, status: "OPEN" },
  dsProposal: {
    module: "DS7001",
    title: "Research Project Proposal",
    deadline: -30,
    status: "CLOSED",
  },
  dsEssay: { module: "DS7002", title: "Ethics Case Study Essay", deadline: 7, status: "OPEN" },
  dsDissertation: {
    module: "DS7001",
    title: `Dissertation (${previousSession})`,
    deadline: -200,
    status: "CLOSED",
  },
  bmCaseStudy: { module: "BM4001", title: "Case Study Analysis", deadline: -20, status: "CLOSED" },
} satisfies Record<
  string,
  { module: ModuleCode; title: string; deadline: number; status: AssessmentStatus }
>;

type AssessmentKey = keyof typeof assessments;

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
    // Overdue: paid less than a third. Results withheld for outstanding fees.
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
      { assessment: "csPortfolio", score: 58, status: "WITHHELD", withheld: "OUTSTANDING_FEES" },
      { assessment: "csSqlTest", score: 61, status: "WITHHELD", withheld: "OUTSTANDING_FEES" },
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
    marks: [{ assessment: "dsProposal", score: 69, status: "DRAFT" }],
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
      { assessment: "csSqlTest", score: 39, status: "DRAFT" },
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

// ─── Logins ──────────────────────────────────────────────────────────────────

const staff = [{ name: "Sarah Mitchell", email: "registry@uni.example" }];

// ─── Seeding ────────────────────────────────────────────────────────────────

function emailFor(fullName: string): string {
  return `${fullName
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .replace(/ /g, ".")}@uni.example`;
}

async function main() {
  await db.$transaction(
    async (tx) => {
      // Children before parents: foreign keys use ON DELETE RESTRICT.
      await tx.session.deleteMany();
      // These point at both students and staff users.
      await tx.statusChange.deleteMany();
      await tx.payment.deleteMany();
      await tx.feeCharge.deleteMany();
      await tx.user.deleteMany();
      await tx.mark.deleteMany();
      await tx.submission.deleteMany();
      await tx.assessment.deleteMany();
      await tx.student.deleteMany();
      await tx.studentNumberCounter.deleteMany();
      await tx.module.deleteMany();
      await tx.programme.deleteMany();

      const staffIds: string[] = [];
      for (const s of staff) {
        const user = await tx.user.create({
          data: { ...s, role: "STAFF", passwordHash: await hashPassword(DEMO_PASSWORD) },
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
          data: { code: m.code, title: m.title, programmeId: programmeIds.get(m.programme)! },
        });
        moduleIds.set(m.code, created.id);
      }

      const assessmentIds = new Map<AssessmentKey, string>();
      for (const [key, a] of Object.entries(assessments) as [
        AssessmentKey,
        (typeof assessments)[AssessmentKey],
      ][]) {
        const created = await tx.assessment.create({
          data: {
            title: a.title,
            moduleId: moduleIds.get(a.module)!,
            deadline: deadline(a.deadline),
            status: a.status,
          },
        });
        assessmentIds.set(key, created.id);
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
        await tx.student.create({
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
              create: { email, role: "STUDENT", passwordHash: await hashPassword(DEMO_PASSWORD) },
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
                publishedAt: m.status === "PUBLISHED" ? day(-5) : null,
              })),
            },
          },
        });
      }
    },
    { timeout: 30_000 },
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
