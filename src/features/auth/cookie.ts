// The session cookie's name and settings, shared by session.ts and proxy.ts.
// No database imports here, so the proxy stays light.

export const SESSION_COOKIE = "session";

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true, // page scripts can't read it, so injected JavaScript can't steal it
    secure: process.env.NODE_ENV === "production", // https only once deployed
    sameSite: "lax", // not sent on cross-site form posts
    path: "/",
    expires,
  } as const;
}
