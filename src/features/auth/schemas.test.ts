import { describe, expect, it } from "vitest";
import { accountStatusSchema, changePasswordSchema, signInSchema } from "./schemas";

describe("signInSchema", () => {
  it("normalises the email so sign-in is case- and space-insensitive", () => {
    const parsed = signInSchema.parse({ email: "  Registry@Uni.Example ", password: "x" });
    expect(parsed.email).toBe("registry@uni.example");
  });

  it("rejects missing fields and oversized passwords", () => {
    expect(signInSchema.safeParse({ email: "", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.c", password: "" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.c", password: null }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.c", password: "x".repeat(257) }).success).toBe(
      false,
    );
  });

  it("keeps the password exactly as typed (no trimming)", () => {
    expect(signInSchema.parse({ email: "a@b.c", password: " pass " }).password).toBe(" pass ");
  });
});

describe("changePasswordSchema", () => {
  const valid = {
    currentPassword: "abcd-efgh-jkmn",
    newPassword: "a long new one",
    confirmPassword: "a long new one",
  };
  const fieldsOf = (input: object) =>
    changePasswordSchema.safeParse(input).error?.issues.map((i) => i.path.join("."));

  it("accepts a new password of 10+ characters, typed twice", () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true);
  });

  it("refuses a short one, a mismatch, and reusing the current one", () => {
    expect(fieldsOf({ ...valid, newPassword: "short", confirmPassword: "short" })).toEqual([
      "newPassword",
    ]);
    expect(fieldsOf({ ...valid, confirmPassword: "a long new 0ne" })).toEqual(["confirmPassword"]);
    expect(
      fieldsOf({
        ...valid,
        newPassword: valid.currentPassword,
        confirmPassword: valid.currentPassword,
      }),
    ).toEqual(["newPassword"]);
  });
});

describe("accountStatusSchema", () => {
  it("reads booleans and the strings a form sends, and never treats 'false' as true", () => {
    expect(accountStatusSchema.parse({ active: false }).active).toBe(false);
    expect(accountStatusSchema.parse({ active: "false" }).active).toBe(false);
    expect(accountStatusSchema.parse({ active: "true" }).active).toBe(true);
    expect(accountStatusSchema.safeParse({ active: "yes please" }).success).toBe(false);
  });
});
