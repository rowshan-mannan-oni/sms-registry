import { describe, expect, it } from "vitest";
import { signInSchema } from "./schemas";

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
