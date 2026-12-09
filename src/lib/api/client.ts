/**
 * Browser API client. Talks only to our BFF (/api/ps/*), never to the API
 * directly, so no token ever lives in JS.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Field-level validation errors, when the API returns them */
    readonly fieldErrors: Record<string, string> = {},
    readonly retryAfterSeconds?: number,
    /** API path that failed, e.g. "auth/login" */
    readonly path = "",
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** A 401 on a normal call means the session died; on auth/* it's just bad credentials. */
  get isSessionExpired() {
    return this.status === 401 && !this.path.startsWith("auth/");
  }

  get isNetwork() {
    return this.status === 0 || this.status === 502 || this.status === 504;
  }
  get isRateLimited() {
    return this.status === 429;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
}

const FRIENDLY: Record<number, string> = {
  400: "Some details look wrong. Please check and try again.",
  401: "Your session has ended. Please log in again.",
  403: "You don't have permission to do that yet.",
  404: "We couldn't find what you were looking for.",
  409: "That already exists.",
  422: "Some details look wrong. Please check and try again.",
  429: "Too many attempts. Please wait a moment and try again.",
  500: "Something went wrong on our side. Please try again.",
  503: "This service is temporarily unavailable. Please try again shortly.",
};

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** NestJS-style errors: { statusCode, message: string | string[], error, code? } */
function toApiError(status: number, body: unknown, retryAfter: string | null, path = ""): ApiError {
  const b = isObj(body) ? body : {};
  const inner = isObj(b.error) ? b.error : b;
  const code = String(inner.code ?? b.code ?? (typeof b.error === "string" ? b.error : "") ?? "") || `HTTP_${status}`;

  const fieldErrors: Record<string, string> = {};
  let message: string | undefined;
  const raw = inner.message ?? b.message;
  if (Array.isArray(raw)) {
    // class-validator messages look like "email must be an email"
    for (const m of raw.map(String)) {
      const field = m.split(" ")[0];
      fieldErrors[field] ??= m;
    }
    message = raw.map(String)[0];
  } else if (typeof raw === "string") {
    message = raw;
  }
  if (isObj(inner.errors)) {
    for (const [k, v] of Object.entries(inner.errors)) fieldErrors[k] = Array.isArray(v) ? String(v[0]) : String(v);
  }

  return new ApiError(
    status,
    code,
    message || FRIENDLY[status] || "Something went wrong. Please try again.",
    fieldErrors,
    retryAfter ? Number(retryAfter) : undefined,
    path,
  );
}

/** Unwrap a `{ success, data }` / `{ statusCode, data }` envelope if present. */
function unwrap<T>(body: unknown): T {
  if (isObj(body) && "data" in body && ("success" in body || "statusCode" in body || "message" in body)) {
    return body.data as T;
  }
  return body as T;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** Sent as Idempotency-Key so the BFF runs duplicate submissions only once. */
  idempotencyKey?: string;
};

export function buildPath(path: string, query?: Query): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "" && v !== "all") qs.set(k, String(v));
  }
  const s = qs.toString();
  return `/api/ps/${path.replace(/^\/+/, "")}${s ? `?${s}` : ""}`;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, body, signal, idempotencyKey } = opts;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(buildPath(path, query), {
      method,
      signal,
      credentials: "same-origin",
      headers: {
        accept: "application/json",
        ...(body && !isForm ? { "content-type": "application/json" } : {}),
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(0, "NETWORK_ERROR", "You appear to be offline. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) throw toApiError(res.status, data, res.headers.get("retry-after"), path.replace(/^\/+/, ""));
  return unwrap<T>(data);
}

/** Downloads a file (e.g. CSV export) through the BFF. */
export async function download(path: string, query: Query, fallbackName: string) {
  const res = await fetch(buildPath(path, query), { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw toApiError(res.status, body, null, path);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") ?? "";
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}
