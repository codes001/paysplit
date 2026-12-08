import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route guard (Next 16 "proxy", formerly middleware).
 * It only checks that a session cookie exists; the API enforces real
 * authorisation, and an expired token is handled by the BFF clearing the cookie.
 */

const SESSION_COOKIE = "ps_session";
const PROTECTED = ["/dashboard", "/transactions", "/destinations", "/split-rules", "/settings", "/kyc", "/notifications"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);

  if (!hasSession && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = new URL("/", req.url);
    url.searchParams.set("auth", "login");
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (hasSession && pathname === "/" && !req.nextUrl.searchParams.has("auth")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
