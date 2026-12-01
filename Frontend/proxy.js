import { NextResponse } from "next/server";

/**
 * First line of defence only: visitors without a customer session cookie are
 * sent to sign in before opening the portal. The API checks the real session
 * and the agent access on every request.
 */
function hasSessionCookie(request) {
  return request.cookies.getAll().some((cookie) => cookie.name.endsWith("scorpion.session_token"));
}

export function proxy(request) {
  if (!hasSessionCookie(request)) {
    const url = request.nextUrl.clone();
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(next)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/portal", "/portal/:path*"] };
