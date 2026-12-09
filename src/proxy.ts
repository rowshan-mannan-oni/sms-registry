// Runs before every page request. Two quick jobs, no database:
// 1. No session cookie on a private page → send to /login, remembering where they were going.
// 2. Session cookie present → refresh its expiry, so an active session doesn't drop
//    (the Session row in the database is what really decides whether it's valid).
//
// This is only a convenience redirect. The real checks are requireStaff()/requireStudent()
// in each page and action, because the proxy never sees the database.

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/features/auth/cookie";
import { sessionExpiry } from "@/features/auth/rules";

/** Pages anyone can open. Everything else needs a session (deny by default). */
const PUBLIC_PATHS = ["/login"];

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const { pathname, search } = request.nextUrl;

  if (!token && !PUBLIC_PATHS.includes(pathname)) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const response = NextResponse.next();
  if (token && request.method === "GET") {
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(sessionExpiry(new Date())));
  }
  return response;
}

export const config = {
  // Skip API routes (they answer 401 themselves), Next's own files and anything with a
  // file extension (images, favicon), so CSS/JS never get redirected to the login page.
  matcher: ["/((?!api/|_next/static|_next/image|.*\\..*).*)"],
};
