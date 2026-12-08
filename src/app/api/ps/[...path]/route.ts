import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  SETUP_COOKIE,
  apiBaseUrl,
  expiredCookie,
  extractToken,
  sessionCookie,
  setupCookie,
} from "@/server/session";

/**
 * Backend-for-frontend proxy: /api/ps/<path> → <API>/api/v1/<path>
 *
 * - Attaches the bearer token from the httpOnly cookie.
 * - Captures tokens from auth responses into cookies and strips them from the body.
 * - Blocks admin routes (customer app needs none of them — least privilege).
 * - Rejects cross-origin writes (CSRF) and normalises upstream failures.
 */

const UPSTREAM_TIMEOUT_MS = 20_000;
const FORWARD_REQ_HEADERS = ["content-type", "accept"];
const FORWARD_RES_HEADERS = ["content-type", "content-disposition", "retry-after"];

type Ctx = { params: Promise<{ path: string[] }> };

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ code, message }, { status });
}

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

async function handle(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const route = path.join("/");

  if (path[0] === "admin") return errorResponse(404, "NOT_FOUND", "Not found");
  if (req.method !== "GET" && req.method !== "HEAD" && !isSameOrigin(req)) {
    return errorResponse(403, "FORBIDDEN_ORIGIN", "Cross-origin request blocked");
  }

  const jar = await cookies();
  const isPasswordSet = route === "auth/password/set";
  const bearer = isPasswordSet ? jar.get(SETUP_COOKIE)?.value : jar.get(SESSION_COOKIE)?.value;

  const headers = new Headers();
  for (const h of FORWARD_REQ_HEADERS) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (bearer) headers.set("authorization", `Bearer ${bearer}`);

  // Read the body once: we may need `rememberMe` from the login payload.
  const rawBody = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();
  let rememberMe = false;
  if (route === "auth/login" && rawBody) {
    try {
      rememberMe = Boolean(JSON.parse(new TextDecoder().decode(rawBody)).rememberMe);
    } catch {
      /* invalid JSON — upstream will reject it */
    }
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBaseUrl()}/api/v1/${route}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: rawBody,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return timedOut
      ? errorResponse(504, "UPSTREAM_TIMEOUT", "PaySplit took too long to respond. Please try again.")
      : errorResponse(502, "UPSTREAM_UNAVAILABLE", "We couldn't reach PaySplit. Check your connection and try again.");
  }

  // Logout always ends the local session, whatever upstream said.
  if (route === "auth/logout") {
    const res = new NextResponse(null, { status: 204 });
    res.cookies.set(expiredCookie(SESSION_COOKIE));
    return res;
  }

  const resHeaders = new Headers();
  for (const h of FORWARD_RES_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) resHeaders.set(h, v);
  }
  resHeaders.set("cache-control", "no-store");

  const isJson = upstream.headers.get("content-type")?.includes("application/json");

  // Non-JSON (e.g. CSV export) streams straight through.
  if (!isJson) {
    return new NextResponse(upstream.body, { status: upstream.status, headers: resHeaders });
  }

  const json: unknown = await upstream.json().catch(() => null);
  const capturesToken =
    upstream.ok &&
    // password/change may rotate the token (it signs out other sessions)
    ["auth/login", "auth/email/verify", "auth/password/set", "auth/password/change"].includes(route);

  if (capturesToken) {
    const { token, safeBody } = extractToken(json);
    const res = NextResponse.json(safeBody, { status: upstream.status, headers: resHeaders });
    if (token) {
      if (route === "auth/email/verify") {
        res.cookies.set(setupCookie(token));
      } else {
        res.cookies.set(sessionCookie(token, rememberMe));
        res.cookies.set(expiredCookie(SETUP_COOKIE));
      }
    }
    return res;
  }

  const res = NextResponse.json(json, { status: upstream.status, headers: resHeaders });

  // A dead session on any authenticated call → drop the cookie.
  if (upstream.status === 401 && bearer && !route.startsWith("auth/")) {
    res.cookies.set(expiredCookie(SESSION_COOKIE));
  }
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
