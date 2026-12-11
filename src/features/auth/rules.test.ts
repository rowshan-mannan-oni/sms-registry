import { describe, expect, it } from "vitest";
import {
  canManageStaffAccount,
  homeFor,
  safeRedirectPath,
  sessionExpiry,
  shouldRenew,
} from "./rules";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-09T12:00:00Z");

describe("session lifetime", () => {
  it("expires 7 days after it starts", () => {
    expect(sessionExpiry(now).getTime() - now.getTime()).toBe(7 * DAY);
  });

  it("renews only once less than half the lifetime is left", () => {
    expect(shouldRenew(new Date(now.getTime() + 7 * DAY), now)).toBe(false); // brand new
    expect(shouldRenew(new Date(now.getTime() + 3.5 * DAY), now)).toBe(false); // exactly half
    expect(shouldRenew(new Date(now.getTime() + 3 * DAY), now)).toBe(true);
    expect(shouldRenew(new Date(now.getTime() + 1000), now)).toBe(true);
  });
});

describe("homeFor", () => {
  it("sends each role to its own area", () => {
    expect(homeFor("REGISTRY")).toBe("/staff");
    expect(homeFor("ACADEMIC")).toBe("/staff");
    expect(homeFor("STUDENT")).toBe("/student");
  });
});

describe("safeRedirectPath", () => {
  it("keeps paths on this site, with their query", () => {
    expect(safeRedirectPath("/staff/students")).toBe("/staff/students");
    expect(safeRedirectPath("/staff/students?q=ali&page=2")).toBe("/staff/students?q=ali&page=2");
  });

  it.each([
    ["protocol-relative", "//evil.com"],
    ["backslash trick", "/\\evil.com"],
    ["absolute URL", "https://evil.com/staff"],
    ["javascript URL", "javascript:alert(1)"],
    ["relative path", "staff"],
    ["empty", ""],
    ["the login page itself", "/login"],
    ["not a string", ["/staff"]],
    ["missing", null],
  ])("refuses %s", (_label, value) => {
    expect(safeRedirectPath(value)).toBeNull();
  });

  it("refuses absurdly long values", () => {
    expect(safeRedirectPath("/" + "a".repeat(3000))).toBeNull();
  });
});

describe("canManageStaffAccount", () => {
  it("lets Registry manage Academic accounts only", () => {
    expect(canManageStaffAccount("REGISTRY", "ACADEMIC")).toBe(true);
    expect(canManageStaffAccount("REGISTRY", "REGISTRY")).toBe(false);
    expect(canManageStaffAccount("REGISTRY", "STUDENT")).toBe(false);
  });

  it("gives Academic and Student no account management", () => {
    for (const actor of ["ACADEMIC", "STUDENT"] as const) {
      for (const target of ["REGISTRY", "ACADEMIC", "STUDENT"] as const) {
        expect(canManageStaffAccount(actor, target)).toBe(false);
      }
    }
  });
});
