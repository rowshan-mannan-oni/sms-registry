import { describe, expect, it } from "vitest";
import { applyFormat, inline, linkify, parseBrief } from "./brief";

const t = (text: string) => [{ text }];

describe("parseBrief", () => {
  it("is empty for empty or blank text", () => {
    expect(parseBrief("")).toEqual([]);
    expect(parseBrief(" \n\n  \n")).toEqual([]);
  });

  it("splits paragraphs on blank lines and keeps single line breaks", () => {
    expect(parseBrief("First line\nsecond line\n\nNext paragraph")).toEqual([
      { type: "paragraph", lines: [t("First line"), t("second line")] },
      { type: "paragraph", lines: [t("Next paragraph")] },
    ]);
  });

  it("reads Windows line endings", () => {
    expect(parseBrief("One\r\n\r\nTwo")).toHaveLength(2);
  });

  it("makes bullet lists from -, * and •", () => {
    expect(parseBrief("Include:\n- an ER diagram\n* 2,000 words\n• references")).toEqual([
      { type: "paragraph", lines: [t("Include:")] },
      { type: "bullets", items: [t("an ER diagram"), t("2,000 words"), t("references")] },
    ]);
  });

  it("makes numbered lists from 1. and 1)", () => {
    expect(parseBrief("1. Plan\n2) Write")).toEqual([
      { type: "numbered", items: [t("Plan"), t("Write")] },
    ]);
  });

  it("starts a new list when the kind of list changes", () => {
    expect(parseBrief("- a\n1. b").map((b) => b.type)).toEqual(["bullets", "numbered"]);
  });

  it("doesn't treat a hyphen without a space, or a year, as a list", () => {
    expect(parseBrief("-not a list\n2026. was a year")[0].type).toBe("paragraph");
    expect(parseBrief("2026 cohort")[0].type).toBe("paragraph");
  });

  it("keeps markup as plain text", () => {
    expect(parseBrief("<script>alert(1)</script>")).toEqual([
      { type: "paragraph", lines: [t("<script>alert(1)</script>")] },
    ]);
  });
});

describe("linkify", () => {
  it("links http and https addresses", () => {
    expect(linkify("Read https://example.ac.uk/guide now")).toEqual([
      { text: "Read " },
      { text: "https://example.ac.uk/guide", href: "https://example.ac.uk/guide" },
      { text: " now" },
    ]);
  });

  it("leaves sentence punctuation outside the link", () => {
    const parts = linkify("See https://example.ac.uk/a?b=1. Then (https://x.uk/y).");
    expect(parts.filter((p) => "href" in p).map((p) => p.text)).toEqual([
      "https://example.ac.uk/a?b=1",
      "https://x.uk/y",
    ]);
  });

  it("never links other schemes", () => {
    for (const text of ["javascript:alert(1)", "data:text/html,x", "ftp://x.uk", "//evil.com"]) {
      expect(linkify(text).some((p) => "href" in p)).toBe(false);
    }
  });

  it("returns the text unchanged when there is no link", () => {
    expect(linkify("No links here.")).toEqual(t("No links here."));
  });
});

describe("headings", () => {
  it("turns # to ### lines into a heading block, ending the paragraph", () => {
    expect(parseBrief("Intro\n## What to submit\nA report")).toEqual([
      { type: "paragraph", lines: [[{ text: "Intro" }]] },
      { type: "heading", content: [{ text: "What to submit" }] },
      { type: "paragraph", lines: [[{ text: "A report" }]] },
    ]);
    expect(parseBrief("# One")[0].type).toBe("heading");
    expect(parseBrief("### Three")[0].type).toBe("heading");
  });

  it("needs a space and some text: a hashtag or a lone # stays a paragraph", () => {
    expect(parseBrief("#hashtag")[0].type).toBe("paragraph");
    expect(parseBrief("## ")[0].type).toBe("paragraph");
    expect(parseBrief("#### Four")[0].type).toBe("paragraph");
  });
});

describe("inline", () => {
  it("reads **bold** and *italic*", () => {
    expect(inline("A **PDF** report, *max* 2,000 words")).toEqual([
      { text: "A " },
      { text: "PDF", bold: true },
      { text: " report, " },
      { text: "max", italic: true },
      { text: " 2,000 words" },
    ]);
  });

  it("allows italic inside bold, and links inside either", () => {
    expect(inline("**read *this* first**")).toEqual([
      { text: "read ", bold: true },
      { text: "this", bold: true, italic: true },
      { text: " first", bold: true },
    ]);
    expect(inline("*see https://example.ac.uk/a*")).toEqual([
      { text: "see ", italic: true },
      { text: "https://example.ac.uk/a", href: "https://example.ac.uk/a", italic: true },
    ]);
  });

  it("leaves stray or spaced stars as typed", () => {
    for (const text of ["2 * 3 * 4", "a * b", "**", "** not bold **", "* not italic *", "5*"]) {
      expect(
        inline(text)
          .map((p) => p.text)
          .join(""),
      ).toBe(text);
      expect(inline(text).some((p) => p.bold || p.italic)).toBe(false);
    }
  });

  it("works in lists, after the list mark", () => {
    expect(parseBrief("* **Bold** item")).toEqual([
      { type: "bullets", items: [[{ text: "Bold", bold: true }, { text: " item" }]] },
    ]);
  });
});

describe("applyFormat", () => {
  it("wraps the selection, keeping spaces outside, and selects the text inside", () => {
    expect(applyFormat("a big word", 2, 6, "bold")).toEqual({
      value: "a **big** word",
      start: 4,
      end: 7,
    });
    expect(applyFormat("a big word", 1, 6, "italic")).toEqual({
      value: "a *big* word",
      start: 3,
      end: 6,
    });
  });

  it("inserts a placeholder to type over when nothing is selected", () => {
    expect(applyFormat("ab", 1, 1, "bold")).toEqual({
      value: "a**bold text**b",
      start: 3,
      end: 12,
    });
  });

  it("starts each selected line with the mark, replacing an existing one", () => {
    expect(applyFormat("x\none\ntwo\ny", 2, 9, "numbered").value).toBe("x\n1. one\n2. two\ny");
    expect(applyFormat("- one", 3, 3, "heading").value).toBe("## one");
    expect(applyFormat("one\ntwo", 0, 0, "bullets").value).toBe("- one\ntwo");
  });

  it("round-trips through the parser", () => {
    const { value } = applyFormat("Submit a report", 9, 15, "bold");
    expect(parseBrief(value)).toEqual([
      { type: "paragraph", lines: [[{ text: "Submit a " }, { text: "report", bold: true }]] },
    ]);
  });
});
