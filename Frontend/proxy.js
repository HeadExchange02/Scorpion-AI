import { NextResponse } from "next/server";
import { AUTH_ENABLED } from "@/lib/features";

/**
 * While customer accounts are off, every account page goes to /hire.
 * When they are on, visitors without a session cookie are sent to sign in before
 * opening the portal. The API still checks the real session on every request.
 */
function hasSessionCookie(request) {
  return request.cookies.getAll().some((cookie) => cookie.name.endsWith("scorpion.session_token"));
}

export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const url = request.nextUrl.clone();
  if (!AUTH_ENABLED) {
    url.pathname = "/hire";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/portal") && !hasSessionCookie(request)) {
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/portal", "/portal/:path*", "/login", "/signup", "/forgot-password", "/reset-password"] };
