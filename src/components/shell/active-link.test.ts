import { describe, expect, it } from "vitest";
import { isActiveLink } from "./active-link";

describe("isActiveLink", () => {
  it("matches an area home only on itself", () => {
    expect(isActiveLink("/staff", "/staff")).toBe(true);
    expect(isActiveLink("/staff/students", "/staff")).toBe(false);
  });

  it("matches a section and its sub-pages, not look-alikes", () => {
    expect(isActiveLink("/staff/students", "/staff/students")).toBe(true);
    expect(isActiveLink("/staff/students/abc", "/staff/students")).toBe(true);
    expect(isActiveLink("/staff/students-archive", "/staff/students")).toBe(false);
  });
});
