// Calls our API from the browser and always gives back { ok, data } or { ok, error },
// so forms handle every failure (validation, conflict, offline) the same way.

import type { FieldErrors } from "./errors";

export type ApiError = { code: string; message: string; fields?: FieldErrors };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export async function apiRequest<T>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    // FormData (a file upload) sets its own multipart content type.
    response = await fetch(
      url,
      body instanceof FormData
        ? { method, body }
        : {
            method,
            headers: { "content-type": "application/json" },
            body: body === undefined ? undefined : JSON.stringify(body),
          },
    );
  } catch {
    return {
      ok: false,
      error: {
        code: "NETWORK",
        message: "Couldn’t reach the server. Check your connection and try again.",
      },
    };
  }

  const json = await response.json().catch(() => null);
  if (response.ok && json && "data" in json) return { ok: true, data: json.data as T };
  return {
    ok: false,
    error: json?.error ?? { code: "UNKNOWN", message: "Something went wrong. Try again." },
  };
}
