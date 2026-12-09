import { describe, expect, it } from "vitest";
import { chargeSchema, paymentSchema, voidPaymentSchema } from "./schemas";

const payment = {
  amount: "1,250.50",
  paidOn: "2026-12-01",
  reference: "  bacs-001 ",
  method: "BANK_TRANSFER",
};

const fieldsOf = (result: { error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((i) => i.path.join("."));

describe("paymentSchema", () => {
  it("converts the amount to pence and normalises the reference", () => {
    expect(paymentSchema.parse({ ...payment, note: "  " })).toEqual({
      amount: 125_050,
      paidOn: "2026-12-01",
      reference: "BACS-001",
      method: "BANK_TRANSFER",
      note: undefined,
    });
  });

  it.each(["0", "0.00", "12.345", "-5", "100,000.01", "abc", ""])("refuses amount %j", (amount) => {
    expect(fieldsOf(paymentSchema.safeParse({ ...payment, amount }))).toEqual(["amount"]);
  });

  it("accepts the maximum, £100,000.00", () => {
    expect(paymentSchema.parse({ ...payment, amount: "100,000" }).amount).toBe(10_000_000);
  });

  it("refuses a number instead of a string, a fake date, a blank reference and an unknown method", () => {
    const result = paymentSchema.safeParse({
      amount: 50,
      paidOn: "2026-02-30",
      reference: "   ",
      method: "CHEQUE",
    });
    expect(fieldsOf(result)).toEqual(["amount", "paidOn", "reference", "method"]);
  });
});

describe("voidPaymentSchema", () => {
  it("needs a reason", () => {
    expect(voidPaymentSchema.safeParse({ reason: "  " }).success).toBe(false);
  });
});

describe("chargeSchema", () => {
  it("needs a due date for a charge", () => {
    const result = chargeSchema.safeParse({
      kind: "CHARGE",
      description: "Resit fee",
      amount: "250",
    });
    expect(fieldsOf(result)).toEqual(["dueDate"]);
  });

  it("takes a credit without a due date, as a positive amount", () => {
    expect(
      chargeSchema.parse({ kind: "CREDIT", description: "Hardship bursary", amount: "500" }),
    ).toEqual({ kind: "CREDIT", description: "Hardship bursary", amount: 50_000 });
  });

  it("refuses an unknown kind", () => {
    expect(chargeSchema.safeParse({ kind: "REFUND", description: "x", amount: "1" }).success).toBe(
      false,
    );
  });
});
