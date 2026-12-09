// Errors the app throws on purpose. Each carries the HTTP status and a stable code,
// so the API can turn it into a consistent JSON error without guessing.

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: FieldErrors,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The request itself is malformed (not JSON, wrong content type). */
export class BadRequestError extends AppError {
  constructor(message: string) {
    super(400, "BAD_REQUEST", message);
  }
}

/** Not signed in. */
export class UnauthorizedError extends AppError {
  constructor(message = "Sign in to continue.") {
    super(401, "UNAUTHORIZED", message);
  }
}

/** Signed in, but not allowed to do this. */
export class ForbiddenError extends AppError {
  constructor(message = "You don't have permission to do this.") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "This record doesn't exist.") {
    super(404, "NOT_FOUND", message);
  }
}

/** The request body is bigger than we accept. */
export class PayloadTooLargeError extends AppError {
  constructor(message: string) {
    super(413, "PAYLOAD_TOO_LARGE", message);
  }
}

/** Clashes with existing data, e.g. a duplicate email or payment reference. */
export class ConflictError extends AppError {
  constructor(message: string, fields?: FieldErrors) {
    super(409, "CONFLICT", message, fields);
  }
}

/** Input has the wrong shape; `fields` says which field and why. */
export class ValidationError extends AppError {
  constructor(fields: FieldErrors, message = "Check the highlighted fields.") {
    super(422, "VALIDATION_FAILED", message, fields);
  }
}

/** Well-formed input that breaks a business rule, e.g. Completed → Enrolled. */
export class RuleError extends AppError {
  constructor(message: string) {
    super(422, "RULE_VIOLATION", message);
  }
}
