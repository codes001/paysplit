import "server-only";

/**
 * Session handling for the BFF. The PaySplit API issues bearer JWTs; we keep
 * them in httpOnly cookies so client JavaScript (and any XSS) can't read them.
 */

export const SESSION_COOKIE = "ps_session";
/** Short-lived token returned by email verification, used only to set the password. */
export const SETUP_COOKIE = "ps_setup";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
const SETUP_TTL = 60 * 15;

const base = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function sessionCookie(token: string, remember: boolean) {
  // Without "remember me" this is a browser-session cookie (no maxAge).
  return { name: SESSION_COOKIE, value: token, ...base, ...(remember ? { maxAge: THIRTY_DAYS } : {}) };
}

export function setupCookie(token: string) {
  return { name: SETUP_COOKIE, value: token, ...base, maxAge: SETUP_TTL };
}

export function expiredCookie(name: string) {
  return { name, value: "", ...base, maxAge: 0 };
}

export function apiBaseUrl(): string {
  const url = process.env.PAYSPLIT_API_URL;
  if (!url) throw new Error("PAYSPLIT_API_URL is not set");
  return url.replace(/\/+$/, "");
}

const TOKEN_KEYS = ["accessToken", "access_token", "token", "setupToken", "setup_token"] as const;

/**
 * The API's response envelope isn't fully specified, so look for the token
 * at the top level and one level down (e.g. `data`). Returns the token and a
 * copy of the body with every token field removed before it reaches the browser.
 */
export function extractToken(body: unknown): { token: string | null; safeBody: unknown } {
  if (!body || typeof body !== "object") return { token: null, safeBody: body };
  let token: string | null = null;

  const scrub = (obj: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if ((TOKEN_KEYS as readonly string[]).includes(k) && typeof v === "string") {
        token ??= v;
        continue;
      }
      if (k === "tokens" && v && typeof v === "object") {
        const t = v as Record<string, unknown>;
        const found = TOKEN_KEYS.map((key) => t[key]).find((x) => typeof x === "string");
        if (typeof found === "string") token ??= found;
        continue;
      }
      out[k] = v && typeof v === "object" && !Array.isArray(v) ? scrub(v as Record<string, unknown>) : v;
    }
    return out;
  };

  const safeBody = scrub(body as Record<string, unknown>);
  return { token, safeBody };
}
