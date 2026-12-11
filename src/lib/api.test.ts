import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiHandler, created, errorResponse, parseBody } from "./api";
import { NotFoundError } from "./errors";

// The real getSession needs cookies and the database; here we choose who is signed in.
const session = vi.hoisted(() => ({
  current: null as null | { role: "REGISTRY" | "ACADEMIC" | "STUDENT" },
}));
vi.mock("@/features/auth/session", () => ({ getSession: async () => session.current }));

const noParams = { params: Promise.resolve({}) };
const call = (handler: ReturnType<typeof apiHandler>, request = new Request("http://x/api")) =>
  handler(request, noParams);
const body = (res: Response) => res.json();

beforeEach(() => {
  session.current = { role: "REGISTRY" };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("apiHandler access", () => {
  it("401 when nobody is signed in", async () => {
    session.current = null;
    const res = await call(apiHandler("SIGNED_IN", async () => "secret"));
    expect(res.status).toBe(401);
    expect((await body(res)).error.code).toBe("UNAUTHORIZED");
  });

  it("403 when the role doesn't match", async () => {
    session.current = { role: "STUDENT" };
    const res = await call(apiHandler("STAFF", async () => "secret"));
    expect(res.status).toBe(403);
  });

  it("STAFF lets in Registry and Academic; a staff role only lets in that role", async () => {
    for (const role of ["REGISTRY", "ACADEMIC"] as const) {
      session.current = { role };
      expect((await call(apiHandler("STAFF", async () => "ok"))).status).toBe(200);
    }
    session.current = { role: "ACADEMIC" };
    expect((await call(apiHandler("REGISTRY", async () => "fees"))).status).toBe(403);
    session.current = { role: "REGISTRY" };
    expect((await call(apiHandler("ACADEMIC", async () => "marks"))).status).toBe(403);
    expect((await call(apiHandler("REGISTRY", async () => "fees"))).status).toBe(200);
  });

  it("wraps a plain result as { data } with 200", async () => {
    const res = await call(apiHandler("STAFF", async () => ({ id: 1 })));
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({ data: { id: 1 } });
  });

  it("passes a Response through, e.g. 201 Created", async () => {
    const res = await call(apiHandler("STAFF", async () => created({ id: 2 })));
    expect(res.status).toBe(201);
  });
});

describe("apiHandler errors", () => {
  it("uses an AppError's status and message", async () => {
    const res = await call(
      apiHandler("STAFF", async () => {
        throw new NotFoundError("No such student.");
      }),
    );
    expect(res.status).toBe(404);
    expect(await body(res)).toEqual({ error: { code: "NOT_FOUND", message: "No such student." } });
  });

  it("hides unexpected errors behind a plain 500", async () => {
    const res = await call(
      apiHandler("STAFF", async () => {
        throw new Error("connection string postgres://user:password@host");
      }),
    );
    expect(res.status).toBe(500);
    expect(JSON.stringify(await body(res))).not.toContain("password");
  });
});

describe("parseBody", () => {
  const schema = z.object({ name: z.string().min(1), age: z.number().int() });
  const post = (payload: string, type = "application/json") =>
    new Request("http://x/api", {
      method: "POST",
      headers: { "content-type": type },
      body: payload,
    });

  it("returns the validated body", async () => {
    expect(await parseBody(post('{"name":"Ann","age":30}'), schema)).toEqual({
      name: "Ann",
      age: 30,
    });
  });

  it("400 for a non-JSON content type (blocks cross-site HTML forms)", async () => {
    const res = errorResponse(
      await parseBody(post("name=Ann", "text/plain"), schema).catch((e) => e),
    );
    expect(res.status).toBe(400);
  });

  it("400 for broken JSON", async () => {
    const res = errorResponse(await parseBody(post("{name:"), schema).catch((e) => e));
    expect(res.status).toBe(400);
  });

  it("422 with a message per field", async () => {
    const res = errorResponse(
      await parseBody(post('{"name":"","age":1.5}'), schema).catch((e) => e),
    );
    const { error } = await body(res);
    expect(res.status).toBe(422);
    expect(Object.keys(error.fields)).toEqual(["name", "age"]);
  });
});

describe("database errors", () => {
  // Shapes copied from what Prisma 7 + the pg adapter actually throw.
  const prismaError = (code: string, cause: Record<string, unknown> = {}) =>
    Object.assign(new Error("raw message with row data"), {
      code,
      meta: { driverAdapterError: { cause } },
    });

  it("duplicate payment reference → 409 with a helpful message", async () => {
    const res = errorResponse(
      prismaError("P2002", { constraint: { index: "Payment_reference_active_key" } }),
    );
    expect(res.status).toBe(409);
    const { error } = await body(res);
    expect(error.message).toContain("void the earlier payment");
    expect(Object.keys(error.fields)).toEqual(["reference"]);
  });

  it("unknown duplicate → 409 with a generic message", async () => {
    const res = errorResponse(prismaError("P2002", { constraint: { index: "Something_key" } }));
    expect((await body(res)).error.message).toBe("This record already exists.");
  });

  it("missing record → 404, broken link → 422", async () => {
    expect(errorResponse(prismaError("P2025")).status).toBe(404);
    expect(errorResponse(prismaError("P2003")).status).toBe(422);
  });

  it("CHECK constraint → 422, without the row data", async () => {
    const res = errorResponse(prismaError("P2039", { originalCode: "23514" }));
    expect(res.status).toBe(422);
    expect(JSON.stringify(await body(res))).not.toContain("row data");
  });
});
