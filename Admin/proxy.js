import { NextResponse } from "next/server";

/**
 * First line of defence only: send visitors without a staff session cookie to
 * the sign-in page. Real checks (valid session, MFA done, role permissions)
 * happen on the API for every request.
 */
const PUBLIC_PATHS = ["/login"];

function hasSessionCookie(request) {
  return request.cookies.getAll().some((cookie) => cookie.name.endsWith("scorpion_admin.session_token"));
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  if (!hasSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|brand/|icon.svg|favicon.ico|robots.txt).*)"],
};
