import { describe, expect, it } from "vitest";
import { moduleSchema } from "./schemas";

const valid = { code: " cs4003 ", title: " Web Development ", programmeId: "p1", credits: "30" };

describe("moduleSchema", () => {
  it("trims, capitalises the code and reads credits from a form string", () => {
    expect(moduleSchema.parse(valid)).toEqual({
      code: "CS4003",
      title: "Web Development",
      programmeId: "p1",
      credits: 30,
    });
  });

  it.each(["C4003", "CSABC4003", "CS403", "CS40031", "CS-4003", ""])("refuses code %j", (code) => {
    expect(moduleSchema.safeParse({ ...valid, code }).success).toBe(false);
  });

  it.each(["0", "121", "7.5", "", "abc"])("refuses credits %j", (credits) => {
    expect(moduleSchema.safeParse({ ...valid, credits }).success).toBe(false);
  });

  it("accepts 1 and 120 credits", () => {
    expect(moduleSchema.safeParse({ ...valid, credits: 1 }).success).toBe(true);
    expect(moduleSchema.safeParse({ ...valid, credits: 120 }).success).toBe(true);
  });
});
