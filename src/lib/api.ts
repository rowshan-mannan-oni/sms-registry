// One wrapper for every API route handler, so they all behave the same way:
//   - access is checked first (401 not signed in, 403 wrong role)
//   - success is { data }, failure is { error: { code, message, fields? } }
//   - expected errors (AppError, database conflicts) get a clear message and status
//   - anything unexpected is logged and returns a plain 500, never internal details

import type { z } from "zod";
import { isStaff } from "@/features/auth/rules";
import { getSession, type Session } from "@/features/auth/session";
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PayloadTooLargeError,
  RuleError,
  UnauthorizedError,
  ValidationError,
} from "./errors";

/** STAFF = Registry or Academic. */
type Access = "REGISTRY" | "ACADEMIC" | "STAFF" | "STUDENT" | "SIGNED_IN";

function allows(access: Access, session: Session): boolean {
  if (access === "SIGNED_IN") return true;
  if (access === "STAFF") return isStaff(session.role);
  return session.role === access;
}

type Handler<P> = (
  request: Request,
  context: { params: P; session: Session },
) => Promise<Response | unknown>;

export function apiHandler<P = Record<string, never>>(
  access: Access,
  handler: Handler<P>,
  /** Only for the route that sets a new password: everything else waits until it's done. */
  options: { duringPasswordChange?: boolean } = {},
) {
  return async (request: Request, context: { params: Promise<P> }): Promise<Response> => {
    try {
      const session = await getSession();
      if (!session) throw new UnauthorizedError();
      if (!allows(access, session)) throw new ForbiddenError();
      if (session.mustChangePassword && !options.duringPasswordChange) {
        throw new ForbiddenError("Set your own password first.");
      }

      const result = await handler(request, { params: await context.params, session });
      return result instanceof Response ? result : Response.json({ data: result ?? null });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** 201 Created, for handlers that make a new record. */
export function created(data: unknown): Response {
  return Response.json({ data }, { status: 201 });
}

/** Reads and validates a JSON body. Requiring the JSON content type also blocks
 *  cross-site plain HTML forms, which can't send it. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    throw new BadRequestError("Send the request body as JSON.");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BadRequestError("The request body isn't valid JSON.");
  }
  return validate(schema, body);
}

// Room for the multipart boundaries and headers around the file itself.
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

/**
 * Reads one file from a multipart form. The declared size is checked before the
 * body is read, so an oversized upload is refused without being held in memory.
 * Browsers always send Content-Length for a form upload.
 */
export async function parseUpload(
  request: Request,
  { field, maxBytes }: { field: string; maxBytes: number },
): Promise<{ name: string; type: string; bytes: Uint8Array }> {
  if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
    throw new BadRequestError("Send the file as multipart/form-data.");
  }
  const length = Number(request.headers.get("content-length"));
  if (!Number.isFinite(length) || length <= 0) {
    throw new BadRequestError("The upload has no Content-Length.");
  }
  if (length > maxBytes + MULTIPART_OVERHEAD_BYTES) {
    throw new PayloadTooLargeError(
      `The file is too large. The limit is ${maxBytes / 1024 / 1024} MB.`,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new BadRequestError("The upload couldn't be read. Try again.");
  }
  const file = form.get(field);
  if (!(file instanceof File)) throw new ValidationError({ [field]: ["Choose a file to upload."] });
  return { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
}

/** Validates query parameters (?page=2&status=ENROLLED). */
export function parseQuery<S extends z.ZodType>(request: Request, schema: S): z.infer<S> {
  return validate(schema, Object.fromEntries(new URL(request.url).searchParams));
}

function validate<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    (fields[key] ??= []).push(issue.message);
  }
  throw new ValidationError(fields);
}

// Friendly messages for unique constraints, by constraint name (see the migrations),
// and the form field to highlight.
const DUPLICATES: Record<string, { message: string; field?: string }> = {
  Student_email_key: { message: "A student with this email already exists.", field: "email" },
  User_email_key: { message: "An account with this email already exists.", field: "email" },
  Payment_reference_active_key: {
    message:
      "This reference is already used by another payment. Check the receipt or void the earlier payment.",
    field: "reference",
  },
  Programme_code_key: { message: "A programme with this code already exists.", field: "code" },
  Module_code_key: { message: "A module with this code already exists.", field: "code" },
  Mark_studentId_assessmentId_key: {
    message: "Someone else has just entered a mark for this student. Reload the marksheet.",
  },
  Extension_studentId_assessmentId_key: {
    message: "Someone else has just given this student an extension. Reload the page.",
  },
  Submission_studentId_assessmentId_key: {
    message: "Another upload for this assessment has just finished. Reload to see it.",
  },
};

/** Turns any thrown error into the API's JSON error response. */
export function errorResponse(error: unknown): Response {
  const known = toAppError(error);
  if (!known) {
    console.error("Unexpected API error:", error);
    return Response.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong. Try again." } },
      { status: 500 },
    );
  }
  const { status, code, message, fields } = known;
  return Response.json({ error: { code, message, ...(fields && { fields }) } }, { status });
}

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;

  // Prisma's known database errors. Their raw messages can contain whole rows of
  // data, so only our own messages are ever sent back.
  const prisma = error as { code?: string; meta?: Record<string, unknown> } | null;
  const cause = (prisma?.meta?.driverAdapterError as { cause?: Record<string, unknown> })?.cause;

  switch (prisma?.code) {
    case "P2002": {
      const constraint = (cause?.constraint as { index?: string } | undefined)?.index ?? "";
      const duplicate = DUPLICATES[constraint];
      if (!duplicate) return new ConflictError("This record already exists.");
      const { message, field } = duplicate;
      return new ConflictError(message, field ? { [field]: [message] } : undefined);
    }
    case "P2025":
      return new NotFoundError();
    case "P2003":
      return new RuleError("A record this depends on doesn't exist.");
  }
  // A CHECK constraint caught something validation missed: refuse, don't crash.
  if (cause?.originalCode === "23514") {
    console.error("CHECK constraint violated:", cause.originalMessage);
    return new RuleError("This change breaks a data rule and wasn't saved.");
  }
  return null;
}
