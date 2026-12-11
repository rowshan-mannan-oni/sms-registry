import { describe, expect, it } from "vitest";
import {
  checkLaterDeadline,
  checkSubmissionFile,
  cleanFileName,
  decideSubmission,
  isLate,
  studentDeadline,
  type SubmissionAttempt,
} from "./rules";

const deadline = new Date("2026-12-01T12:00:00Z");

function attempt(overrides: Partial<SubmissionAttempt> = {}): SubmissionAttempt {
  return {
    now: new Date("2026-11-30T09:00:00Z"),
    studentStatus: "ENROLLED",
    studentProgrammeId: "prog-cs",
    assessment: { programmeId: "prog-cs", status: "OPEN", deadline },
    existing: null,
    ...overrides,
  };
}

describe("isLate", () => {
  it("is on time exactly at the deadline and late one millisecond after", () => {
    expect(isLate(deadline, deadline)).toBe(false);
    expect(isLate(new Date(deadline.getTime() + 1), deadline)).toBe(true);
  });
});

describe("studentDeadline", () => {
  const later = new Date("2026-12-05T12:00:00Z");

  it("is the assessment's deadline without an extension", () => {
    expect(studentDeadline(deadline, null)).toBe(deadline);
  });

  it("is the extension when it's later", () => {
    expect(studentDeadline(deadline, { deadline: later })).toBe(later);
  });

  it("is the assessment's deadline once that has moved past the extension", () => {
    expect(studentDeadline(later, { deadline })).toBe(later);
  });
});

describe("checkLaterDeadline", () => {
  const now = new Date("2026-11-30T09:00:00Z");

  it("allows a later deadline in the future", () => {
    expect(checkLaterDeadline(new Date("2026-12-02T12:00:00Z"), deadline, now)).toBeNull();
  });

  it("refuses the same or an earlier deadline", () => {
    expect(checkLaterDeadline(deadline, deadline, now)).toMatch(/later than the current/);
    expect(checkLaterDeadline(new Date("2026-11-30T12:00:00Z"), deadline, now)).toMatch(/later/);
  });

  it("refuses a deadline in the past, even one later than a passed deadline", () => {
    const afterPassed = new Date("2026-12-03T09:00:00Z");
    expect(checkLaterDeadline(new Date("2026-12-02T12:00:00Z"), deadline, afterPassed)).toMatch(
      /in the future/,
    );
  });

  it("allows moving a deadline that has already passed, to a future time", () => {
    const afterPassed = new Date("2026-12-03T09:00:00Z");
    expect(checkLaterDeadline(new Date("2026-12-04T12:00:00Z"), deadline, afterPassed)).toBeNull();
  });
});

describe("decideSubmission", () => {
  it("accepts a first submission before the deadline", () => {
    expect(decideSubmission(attempt())).toEqual({
      allowed: true,
      isLate: false,
      isResubmission: false,
    });
  });

  it("allows resubmission before the deadline", () => {
    const decision = decideSubmission(
      attempt({ existing: { submittedAt: new Date("2026-11-29T10:00:00Z") } }),
    );
    expect(decision).toEqual({ allowed: true, isLate: false, isResubmission: true });
  });

  it("accepts a first submission after the deadline, flagged late", () => {
    const decision = decideSubmission(attempt({ now: new Date("2026-12-02T09:00:00Z") }));
    expect(decision).toEqual({ allowed: true, isLate: true, isResubmission: false });
  });

  it("refuses any resubmission after the deadline", () => {
    const decision = decideSubmission(
      attempt({
        now: new Date("2026-12-02T09:00:00Z"),
        existing: { submittedAt: new Date("2026-11-29T10:00:00Z") },
      }),
    );
    expect(decision.allowed).toBe(false);
  });

  it("refuses closed assessments, even before the deadline", () => {
    const closed = attempt({ assessment: { programmeId: "prog-cs", status: "CLOSED", deadline } });
    expect(decideSubmission(closed).allowed).toBe(false);
  });

  it.each(["DEFERRED", "WITHDRAWN", "COMPLETED"] as const)(
    "refuses %s students",
    (studentStatus) => {
      expect(decideSubmission(attempt({ studentStatus })).allowed).toBe(false);
    },
  );

  it("refuses students from another programme", () => {
    expect(decideSubmission(attempt({ studentProgrammeId: "prog-ds" })).allowed).toBe(false);
  });
});

describe("checkSubmissionFile", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  const pdf = bytes("%PDF-1.4\n...");
  const docx = bytes("PK\x03\x04....[Content_Types].xml....word/document.xml....");
  const xlsx = bytes("PK\x03\x04....[Content_Types].xml....xl/workbook.xml....");
  const exe = bytes("MZ\x90\x00 this program cannot be run in DOS mode");

  it("accepts a real PDF and a real .docx, and stores our own MIME type", () => {
    expect(checkSubmissionFile({ name: "Essay.PDF", type: "application/pdf", bytes: pdf })).toEqual(
      {
        ok: true,
        extension: "pdf",
        mimeType: "application/pdf",
        displayName: "Essay.PDF",
      },
    );
    const word = checkSubmissionFile({ name: "essay.docx", type: "", bytes: docx });
    expect(word.ok && word.mimeType).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  });

  it.each([
    ["an .exe renamed to .pdf", { name: "essay.pdf", type: "application/pdf", bytes: exe }],
    ["a spreadsheet renamed to .docx", { name: "essay.docx", type: "", bytes: xlsx }],
    ["a PDF named .docx", { name: "essay.docx", type: "", bytes: pdf }],
    ["a type that contradicts the name", { name: "essay.pdf", type: "text/html", bytes: pdf }],
  ])("refuses %s", (_label, file) => {
    expect(checkSubmissionFile(file)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/aren't a real/),
    });
  });

  it.each(["essay.exe", "essay", "essay.doc", "essay.pdf.exe"])("refuses the name %j", (name) => {
    expect(checkSubmissionFile({ name, type: "", bytes: pdf })).toMatchObject({ ok: false });
  });

  it("refuses an empty file and one over 4 MB", () => {
    expect(checkSubmissionFile({ name: "a.pdf", type: "", bytes: new Uint8Array() })).toMatchObject(
      {
        ok: false,
        error: expect.stringMatching(/empty/),
      },
    );
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(pdf);
    expect(checkSubmissionFile({ name: "a.pdf", type: "", bytes: big })).toMatchObject({
      ok: false,
      error: "The file is 4.1 MB. The limit is 4 MB.",
    });
  });
});

describe("cleanFileName", () => {
  it("keeps only the last part of a path", () => {
    expect(cleanFileName("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(cleanFileName("C:\\Users\\amy\\essay.pdf")).toBe("essay.pdf");
  });

  it("removes control and invisible characters, keeps real Unicode", () => {
    expect(cleanFileName("invoice\u202Efdp.exe")).toBe("invoicefdp.exe");
    expect(cleanFileName("line\nbreak\u0000.pdf")).toBe("linebreak.pdf");
    expect(cleanFileName("Zoë Nguyễn – essay 📄.pdf")).toBe("Zoë Nguyễn – essay 📄.pdf");
  });

  it("shortens a very long name but keeps the extension", () => {
    const name = cleanFileName(`${"a".repeat(300)}.docx`);
    expect(name).toHaveLength(150);
    expect(name.endsWith(".docx")).toBe(true);
  });
});
