import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { IdempotencyStore, KEY_PATTERN, sha256Hex, type StoredResponse } from "@/server/idempotency";
import { RateLimiter, rateLimitEnabled, ruleFor } from "@/server/rate-limit";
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
 * Request pipeline:
 *   1. block admin routes and unknown methods; reject cross-origin writes (CSRF)
 *   2. cap request bodies at 5 MB
 *   3. rate limit per client and per action (5 tries / 3 h for sensitive actions; RATE_LIMIT_ENABLED=true)
 *   4. idempotency: duplicate writes with the same Idempotency-Key hit the API once
 *   5. forward with the bearer token from the httpOnly cookie
 *   6. move tokens from auth responses into cookies and strip them from the body
 */

const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const FORWARD_REQ_HEADERS = ["content-type", "accept", "idempotency-key"];
const FORWARD_RES_HEADERS = ["content-type", "content-disposition", "retry-after"];
const TOKEN_ROUTES = ["auth/login", "auth/email/verify", "auth/password/set", "auth/password/change"];
/** Actions also limited per email address, so rotating IPs can't brute-force one account. */
const PER_EMAIL = new Set(["auth/login", "auth/signup", "auth/password/forgot", "auth/email/resend", "auth/password/verify-code"]);

// Module-level: shared by all requests handled by this server instance.
const limiter = new RateLimiter();
const idempotency = new IdempotencyStore();

type Ctx = { params: Promise<{ path: string[] }> };

function errorResponse(status: number, code: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ code, message }, { status, headers });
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

/** Stable, non-reversible client id: the session (hashed) when signed in, else the IP. */
async function clientId(req: NextRequest, token: string | undefined): Promise<string> {
  if (token) return `s:${(await sha256Hex(token)).slice(0, 32)}`;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return `ip:${ip}`;
}

function tooMany(retryAfterSec: number) {
  return errorResponse(429, "RATE_LIMITED", `Too many attempts. Please try again in ${humanWait(retryAfterSec)}.`, {
    "retry-after": String(retryAfterSec),
  });
}

function humanWait(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.ceil((sec % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h} hour${h === 1 ? "" : "s"}`;
  return `${m} minute${m === 1 ? "" : "s"}`;
}

async function handle(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const route = path.join("/");
  const method = req.method;

  if (path[0] === "admin") return errorResponse(404, "NOT_FOUND", "Not found");
  if (!METHODS.has(method)) return errorResponse(405, "METHOD_NOT_ALLOWED", "Method not allowed");
  const isWrite = method !== "GET";
  if (isWrite && !isSameOrigin(req)) return errorResponse(403, "FORBIDDEN_ORIGIN", "Cross-origin request blocked");

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return errorResponse(413, "PAYLOAD_TOO_LARGE", "That upload is too large.");
  }
  const rawBody = isWrite ? await req.arrayBuffer() : undefined;
  if (rawBody && rawBody.byteLength > MAX_BODY_BYTES) {
    return errorResponse(413, "PAYLOAD_TOO_LARGE", "That upload is too large.");
  }

  const jar = await cookies();
  const bearer = route === "auth/password/set" ? jar.get(SETUP_COOKIE)?.value : jar.get(SESSION_COOKIE)?.value;
  const client = await clientId(req, jar.get(SESSION_COOKIE)?.value);

  // --- Rate limiting ---------------------------------------------------------
  const rule = ruleFor(method, route);
  const scopes: string[] = [client];
  let jsonBody: Record<string, unknown> | null = null;
  if (rawBody && req.headers.get("content-type")?.includes("application/json")) {
    try {
      jsonBody = JSON.parse(new TextDecoder().decode(rawBody));
    } catch {
      /* upstream will reject invalid JSON */
    }
  }
  if (PER_EMAIL.has(route) && typeof jsonBody?.email === "string") {
    scopes.push(`email:${(await sha256Hex(jsonBody.email.trim().toLowerCase())).slice(0, 32)}`);
  }
  const limiting = rateLimitEnabled();
  if (limiting) {
    for (const scope of scopes) {
      const r = limiter.hit(scope, rule);
      if (!r.allowed) return tooMany(r.retryAfterSec);
    }
  }

  // --- Forward (optionally idempotent) -----------------------------------------
  const forward = () => callUpstream({ req, route, method, rawBody, bearer, rememberMe: Boolean(jsonBody?.rememberMe) });

  let res: NextResponse;
  const key = isWrite ? req.headers.get("idempotency-key") : null;
  if (key) {
    if (!KEY_PATTERN.test(key)) return errorResponse(400, "BAD_IDEMPOTENCY_KEY", "Invalid Idempotency-Key header");
    const fingerprint = `${method} ${route} ${rawBody ? await sha256Hex(rawBody) : ""}`;
    const outcome = await idempotency.run(client, key, fingerprint, async () => toStored(await forward()));
    if ("conflict" in outcome) {
      return errorResponse(422, "IDEMPOTENCY_KEY_REUSED", "This request key was already used for a different request.");
    }
    res = fromStored(outcome.response);
    if (outcome.replayed) res.headers.set("idempotent-replayed", "true");
  } else {
    res = await forward();
  }

  if (limiting && rule.resetOnSuccess && res.status >= 200 && res.status < 300) {
    for (const scope of scopes) limiter.reset(scope, rule);
  }
  return res;
}

async function callUpstream(opts: {
  req: NextRequest;
  route: string;
  method: string;
  rawBody: ArrayBuffer | undefined;
  bearer: string | undefined;
  rememberMe: boolean;
}): Promise<NextResponse> {
  const { req, route, method, rawBody, bearer, rememberMe } = opts;
  const headers = new Headers();
  for (const h of FORWARD_REQ_HEADERS) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (bearer) headers.set("authorization", `Bearer ${bearer}`);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBaseUrl()}/api/v1/${route}${req.nextUrl.search}`, {
      method,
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

  const resHeaders = new Headers({ "cache-control": "no-store" });
  for (const h of FORWARD_RES_HEADERS) {
    const v = upstream.headers.get(h);
    if (v) resHeaders.set(h, v);
  }

  // Non-JSON (e.g. CSV export) streams straight through.
  if (!upstream.headers.get("content-type")?.includes("application/json")) {
    return new NextResponse(upstream.body, { status: upstream.status, headers: resHeaders });
  }

  const json: unknown = await upstream.json().catch(() => null);
  if (!upstream.ok) logUpstreamError(method, route, upstream.status, json);

  if (upstream.ok && TOKEN_ROUTES.includes(route)) {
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

/**
 * One structured line per failed API call — route, status and the API's error
 * code/message only. Never request bodies or ids (BVN/NIN, account numbers).
 */
function logUpstreamError(method: string, route: string, status: number, body: unknown) {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const inner = (b.error && typeof b.error === "object" ? b.error : b) as Record<string, unknown>;
  const message = Array.isArray(inner.message) ? inner.message.join("; ") : inner.message;
  console.warn(
    JSON.stringify({
      event: "upstream_error",
      method,
      // ids in paths (wallets/<uuid>) are fine; nothing in our routes carries PII
      route,
      status,
      code: inner.code ?? b.code ?? null,
      message: typeof message === "string" ? message.slice(0, 200) : null,
    }),
  );
}

async function toStored(res: NextResponse): Promise<StoredResponse> {
  const headers: [string, string][] = [];
  res.headers.forEach((v, k) => {
    if (k !== "set-cookie") headers.push([k, v]);
  });
  for (const c of res.headers.getSetCookie()) headers.push(["set-cookie", c]);
  return { status: res.status, headers, body: res.body ? await res.arrayBuffer() : null };
}

function fromStored(s: StoredResponse): NextResponse {
  const headers = new Headers();
  for (const [k, v] of s.headers) headers.append(k, v);
  return new NextResponse(s.body, { status: s.status, headers });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };

