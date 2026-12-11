import { describe, expect, it } from "vitest";
import { linkify, parseBrief } from "./brief";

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
