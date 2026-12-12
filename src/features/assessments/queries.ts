// Read-only queries for assessments and submissions.
//
// shortcut: assessments have no session field, so "who should submit" is the programme's
// students who enrolled before the deadline. Add Assessment.academicYear if one
// programme runs the same assessment in several sessions.

import { PAGE_SIZE } from "@/lib/config";
import { addDays } from "@/lib/dates";
import { tutorScope, type StaffViewer } from "./access";
import { db } from "@/lib/db";
import { pageWindow, splitPage } from "@/lib/paging";
import { studentDeadline } from "./rules";

const assessmentSummary = {
  id: true,
  title: true,
  deadline: true,
  status: true,
  weight: true,
  module: {
    select: {
      id: true,
      code: true,
      title: true,
      programmeId: true,
      programme: { select: { code: true } },
    },
  },
} as const;

const LIST_ORDER = { DRAFT: 0, OPEN: 1, CLOSED: 2 } as const;

const attachmentSummary = {
  orderBy: { uploadedAt: "asc" },
  select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
} as const;

/**
 * Staff list, with on-time and late counts. Current work in full: drafts, then open
 * (nearest deadline first). Closed assessments pile up every year, so they come a page at
 * a time, most recent first. Academics see only their modules; `moduleId` narrows it to one.
 */
export async function listAssessments(staff: StaffViewer, closedPage = 1, moduleId?: string) {
  const scope = { ...tutorScope(staff), ...(moduleId && { moduleId }) };
  const closedWhere = { ...scope, status: "CLOSED" as const };
  const [current, closedTotal] = await Promise.all([
    db.assessment.findMany({
      where: { ...scope, status: { in: ["DRAFT", "OPEN"] } },
      select: assessmentSummary,
    }),
    db.assessment.count({ where: closedWhere }),
  ]);
  const { skip, ...closedPaging } = pageWindow(closedTotal, closedPage);
  const closed = await db.assessment.findMany({
    where: closedWhere,
    orderBy: [{ deadline: "desc" }, { id: "desc" }],
    skip,
    take: closedPaging.pageSize,
    select: assessmentSummary,
  });
  // Counts for the rows on screen only.
  const submissions = await db.submission.groupBy({
    by: ["assessmentId", "isLate"],
    where: { assessmentId: { in: [...current, ...closed].map((a) => a.id) } },
    _count: { _all: true },
  });
  const withCounts = <T extends { id: string }>(a: T) => {
    const count = (isLate: boolean) =>
      submissions.find((s) => s.assessmentId === a.id && s.isLate === isLate)?._count._all ?? 0;
    return { ...a, onTime: count(false), late: count(true) };
  };

  return {
    current: current
      .map(withCounts)
      .toSorted(
        (a, b) =>
          LIST_ORDER[a.status] - LIST_ORDER[b.status] ||
          a.deadline.getTime() - b.deadline.getTime(),
      ),
    closed: closed.map(withCounts),
    closedPaging,
  };
}

export type AssessmentListItem = Awaited<ReturnType<typeof listAssessments>>["current"][number];

/**
 * One assessment for staff: every submission, and enrolled students who haven't submitted.
 * Null if it doesn't exist or isn't on one of the academic's modules.
 */
export async function getAssessmentDetail(assessmentId: string, staff: StaffViewer) {
  const assessment = await db.assessment.findFirst({
    where: { id: assessmentId, ...tutorScope(staff) },
    select: {
      ...assessmentSummary,
      moduleId: true,
      instructions: true,
      publishedAt: true,
      briefUpdatedAt: true,
      deadlineMovedAt: true,
      deadlineMovedBy: { select: { name: true } },
      attachments: attachmentSummary,
      extensions: {
        orderBy: { deadline: "asc" },
        select: {
          id: true,
          deadline: true,
          reason: true,
          grantedAt: true,
          grantedBy: { select: { name: true } },
          student: { select: { id: true, studentNumber: true, fullName: true } },
        },
      },
      submissions: {
        orderBy: { submittedAt: "asc" },
        select: {
          id: true,
          fileName: true,
          sizeBytes: true,
          submittedAt: true,
          isLate: true,
          attemptCount: true,
          student: { select: { id: true, studentNumber: true, fullName: true, status: true } },
        },
      },
    },
  });
  if (!assessment) return null;

  const missing = await db.student.findMany({
    where: {
      programmeId: assessment.module.programmeId,
      status: "ENROLLED",
      createdAt: { lt: assessment.deadline },
      submissions: { none: { assessmentId } },
    },
    orderBy: { fullName: "asc" },
    select: { id: true, studentNumber: true, fullName: true },
  });
  return { ...assessment, missing };
}

export type AssessmentDetail = NonNullable<Awaited<ReturnType<typeof getAssessmentDetail>>>;

type StudentScope = { programmeId: string; createdAt: Date };

/**
 * What a student can see: published assessments of their programme, due after they
 * enrolled. The one definition used by the list, the assignment page and file downloads.
 */
function visibleTo(student: StudentScope) {
  return {
    status: { not: "DRAFT" },
    module: { programmeId: student.programmeId },
    deadline: { gt: student.createdAt },
  } as const;
}

/**
 * A student sees their own deadline: with an extension, that replaces the assessment's,
 * so every badge, group and upload rule downstream uses it. The reason is never selected.
 */
function withOwnDeadline<T extends { deadline: Date }>(
  assessment: T,
  extensions: { deadline: Date }[],
): T & { extended: boolean } {
  const deadline = studentDeadline(assessment.deadline, extensions[0] ?? null);
  return { ...assessment, deadline, extended: deadline !== assessment.deadline };
}

function studentScope(studentId: string) {
  return db.student.findUniqueOrThrow({
    where: { id: studentId },
    select: { status: true, programmeId: true, createdAt: true },
  });
}

/**
 * A student's assessments (their programme's, from after they enrolled), with their
 * submission; `moduleId` narrows it to one module.
 */
export async function listStudentAssessments(studentId: string, moduleId?: string) {
  const student = await studentScope(studentId);
  const assessments = await db.assessment.findMany({
    where: { ...visibleTo(student), ...(moduleId && { moduleId }) },
    orderBy: { deadline: "asc" },
    select: {
      ...assessmentSummary,
      submissions: {
        where: { studentId },
        select: { id: true, fileName: true, submittedAt: true, isLate: true, attemptCount: true },
      },
      extensions: { where: { studentId }, select: { deadline: true } },
    },
  });
  return {
    student,
    assessments: assessments
      .map(({ submissions, extensions, ...a }) => ({
        ...withOwnDeadline(a, extensions),
        submission: submissions[0] ?? null,
      }))
      // An extension can change the order.
      .toSorted((a, b) => a.deadline.getTime() - b.deadline.getTime()),
  };
}

export type StudentAssessment = Awaited<
  ReturnType<typeof listStudentAssessments>
>["assessments"][number];

/** One assessment as the student sees it: the brief, its files and their own work. Null if hidden. */
export async function getStudentAssessment(studentId: string, assessmentId: string) {
  const student = await studentScope(studentId);
  const assessment = await db.assessment.findFirst({
    where: { id: assessmentId, ...visibleTo(student) },
    select: {
      ...assessmentSummary,
      instructions: true,
      publishedAt: true,
      briefUpdatedAt: true,
      deadlineMovedAt: true,
      attachments: attachmentSummary,
      extensions: { where: { studentId }, select: { deadline: true } },
      submissions: {
        where: { studentId },
        select: {
          id: true,
          fileName: true,
          sizeBytes: true,
          submittedAt: true,
          isLate: true,
          attemptCount: true,
        },
      },
    },
  });
  if (!assessment) return null;
  const { submissions, extensions, ...rest } = assessment;
  return {
    student,
    assessment: { ...withOwnDeadline(rest, extensions), submission: submissions[0] ?? null },
  };
}

/**
 * A brief file, if this user may download it: staff who can see the assessment, or a
 * student who can. Null otherwise, so the route answers 404 either way.
 */
export async function getAttachmentFile(
  attachmentId: string,
  viewer: { staff: StaffViewer } | { studentId: string },
) {
  const where =
    "staff" in viewer
      ? { id: attachmentId, assessment: tutorScope(viewer.staff) }
      : {
          id: attachmentId,
          assessment: visibleTo(await studentScope(viewer.studentId)),
        };
  return db.assessmentAttachment.findFirst({
    where,
    select: { fileName: true, mimeType: true, storageKey: true },
  });
}

/**
 * For downloads. A student's ownership is checked by the caller; staff pass themselves,
 * so an academic gets null for work outside their modules.
 */
export function getSubmissionFile(submissionId: string, staff?: StaffViewer) {
  return db.submission.findFirst({
    where: { id: submissionId, ...(staff && { assessment: tutorScope(staff) }) },
    select: { studentId: true, fileName: true, mimeType: true, storageKey: true },
  });
}

/** Modules for the assessment forms: an academic's own, or all for the Registry. */
export function listModules(staff: StaffViewer) {
  return db.module.findMany({
    where: staff.role === "REGISTRY" ? {} : { tutors: { some: { userId: staff.userId } } },
    orderBy: { code: "asc" },
    select: { id: true, code: true, title: true, programme: { select: { code: true } } },
  });
}

/** Open assessments due within 7 days, soonest first, with how many have handed in. */
export function listUpcomingDeadlines(
  staff: StaffViewer,
  now: Date = new Date(),
  moduleId?: string,
) {
  return db.assessment.findMany({
    where: {
      status: "OPEN",
      deadline: { gt: now, lte: addDays(now, 7) },
      ...tutorScope(staff),
      ...(moduleId && { moduleId }),
    },
    orderBy: { deadline: "asc" },
    select: {
      id: true,
      title: true,
      deadline: true,
      module: { select: { code: true } },
      _count: { select: { submissions: true } },
    },
  });
}

/** Late work handed in within the last `days`, newest first. The window keeps it short. */
export function listRecentLateSubmissions(staff: StaffViewer, now: Date = new Date(), days = 14) {
  return db.submission.findMany({
    where: {
      isLate: true,
      submittedAt: { gte: addDays(now, -days) },
      assessment: tutorScope(staff),
    },
    orderBy: { submittedAt: "desc" },
    select: {
      id: true,
      submittedAt: true,
      student: { select: { fullName: true } },
      assessment: { select: { id: true, title: true } },
    },
  });
}

/** A student's status if they may see this assessment (as on their assignment page), else null. */
export async function studentAccess(studentId: string, assessmentId: string) {
  const student = await studentScope(studentId);
  const visible = await db.assessment.count({ where: { id: assessmentId, ...visibleTo(student) } });
  return visible ? student : null;
}

/**
 * One page of the comments under a brief: the 20 newest (or the 20 before `before`, the
 * oldest comment already seen), shown oldest first, with who wrote them and whether
 * they're staff. `earlier` starts the page before, or is null at the start of the thread.
 * A cursor from another assessment or an unknown one means the newest page.
 */
export async function listComments(assessmentId: string, before?: string) {
  const known =
    before !== undefined &&
    (await db.assessmentComment.count({ where: { id: before, assessmentId } })) > 0;
  const rows = await db.assessmentComment.findMany({
    where: { assessmentId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(known && { cursor: { id: before }, skip: 1 }),
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: commentAuthor,
    },
  });
  const { items, next } = splitPage(rows);
  return { comments: items.reverse().map(withAuthor), earlier: next };
}

const commentAuthor = {
  select: { name: true, role: true, student: { select: { fullName: true } } },
} as const;

type CommentAuthor = { name: string | null; role: string; student: { fullName: string } | null };

function withAuthor<T extends { author: CommentAuthor }>({ author, ...c }: T) {
  return {
    ...c,
    // A CHECK guarantees staff have a name and students a record.
    author: author.name ?? author.student!.fullName,
    staff: author.role !== "STUDENT",
  };
}

/**
 * One page of the comments on every assessment of a module that the viewer can see, newest
 * first, with the assessment each is on. Cursor paging like a single thread: `before` is
 * the last comment already seen; one from elsewhere means the newest page. The caller has
 * already checked the viewer may open the module.
 */
export async function listModuleComments(
  moduleId: string,
  viewer: { staff: StaffViewer } | { studentId: string },
  before?: string,
) {
  const assessment = {
    moduleId,
    ...("staff" in viewer
      ? tutorScope(viewer.staff)
      : visibleTo(await studentScope(viewer.studentId))),
  };
  const known =
    before !== undefined &&
    (await db.assessmentComment.count({ where: { id: before, assessment } })) > 0;
  const rows = await db.assessmentComment.findMany({
    where: { assessment },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(known && { cursor: { id: before }, skip: 1 }),
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: commentAuthor,
      assessment: { select: { id: true, title: true } },
    },
  });
  const { items, next } = splitPage(rows);
  return { comments: items.map(withAuthor), older: next };
}

export type ModuleComment = Awaited<ReturnType<typeof listModuleComments>>["comments"][number];

export type AssessmentCommentView = Awaited<ReturnType<typeof listComments>>["comments"][number];
