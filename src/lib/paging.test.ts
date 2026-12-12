import { describe, expect, it } from "vitest";
import { cursorParam, pageParam, pageWindow, splitPage } from "./paging";

describe("pageWindow", () => {
  it("works out the slice for a page", () => {
    expect(pageWindow(45, 2, 20)).toEqual({
      total: 45,
      page: 2,
      pageCount: 3,
      pageSize: 20,
      skip: 20,
    });
  });

  it("keeps the page within range, and an empty list on page 1", () => {
    expect(pageWindow(45, 9, 20).page).toBe(3);
    expect(pageWindow(45, 0, 20).page).toBe(1);
    expect(pageWindow(0, 4, 20)).toMatchObject({ page: 1, pageCount: 1, skip: 0 });
  });
});

describe("splitPage", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}` }));

  it("keeps the page and points at its last row when there's more", () => {
    expect(splitPage(rows(4), 3)).toEqual({ items: rows(3), next: "r2" });
  });

  it("has no next page when the extra row didn't come back", () => {
    expect(splitPage(rows(3), 3)).toEqual({ items: rows(3), next: null });
    expect(splitPage([], 3)).toEqual({ items: [], next: null });
  });
});

describe("URL params", () => {
  it("reads a page number, falling back to 1", () => {
    expect(pageParam.parse("3")).toBe(3);
    for (const bad of ["0", "-1", "2.5", "abc", undefined]) expect(pageParam.parse(bad)).toBe(1);
  });

  it("reads a cursor, ignoring empty or oversized ones", () => {
    expect(cursorParam.parse("abc")).toBe("abc");
    expect(cursorParam.parse("")).toBeUndefined();
    expect(cursorParam.parse("x".repeat(65))).toBeUndefined();
  });
});
