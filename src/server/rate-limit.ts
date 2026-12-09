/**
 * Per-client, per-action rate limiting for the BFF.
 *
 * Sensitive actions (logging in, verifying codes, KYC submissions, moving money)
 * allow 5 attempts per 3 hours per client. A successful auth attempt clears its
 * counter, so a user who finally types the right password isn't locked out later.
 *
 * Switched off unless RATE_LIMIT_ENABLED=true (so it doesn't get in the way while
 * the app is being tested against the sandbox).
 *
 * Storage is in-memory, so each server instance counts separately: on a single
 * instance (local, or a warm Vercel function) this is exact; across a fleet it's
 * best-effort. A shared store (e.g. Upstash Redis) is the production upgrade.
 * The API applies its own limits too (e.g. a daily BVN/NIN attempt cap).
 */

export type Rule = { bucket: string; limit: number; windowMs: number; resetOnSuccess?: boolean };

export const STRICT_WINDOW_MS = 3 * 60 * 60_000; // 3 hours
const strict = (bucket: string, resetOnSuccess = false): Rule => ({ bucket, limit: 5, windowMs: STRICT_WINDOW_MS, resetOnSuccess });

export function rateLimitEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.RATE_LIMIT_ENABLED === "true";
}

/** Exact routes (method + path) that are rate-limited strictly. */
const STRICT: Record<string, Rule> = {
  "POST auth/login": strict("login", true),
  "POST auth/signup": strict("signup"),
  "POST auth/email/verify": strict("verify-email", true),
  "POST auth/email/resend": strict("resend-email"),
  "POST auth/password/set": strict("set-password", true),
  "POST auth/password/forgot": strict("forgot-password"),
  "POST auth/password/verify-code": strict("reset-code", true),
  "POST auth/password/reset": strict("reset-password", true),
  "POST auth/password/change": strict("change-password", true),
  "PUT kyc/profile": strict("kyc-profile"),
  "POST kyc/identity/nigeria": strict("kyc-identity"),
  "POST kyc/identity/international": strict("kyc-identity"),
  "POST kyc/liveness": strict("kyc-liveness"),
  "POST salary-account/identity": strict("salary-identity"),
  "POST salary-account/simulate-credit": strict("simulate-credit"),
  "POST split-runs": strict("run-now"),
};

/** Prefix rules for paths with ids, e.g. POST wallets/:id/move. */
const STRICT_PATTERNS: [RegExp, Rule][] = [[/^POST wallets\/[^/]+\/move$/, strict("move-money")]];

const WRITE: Rule = { bucket: "write", limit: 60, windowMs: 60_000 };
const READ: Rule = { bucket: "read", limit: 300, windowMs: 60_000 };

export function ruleFor(method: string, route: string): Rule {
  const key = `${method} ${route}`;
  return (
    STRICT[key] ??
    STRICT_PATTERNS.find(([re]) => re.test(key))?.[1] ??
    (method === "GET" || method === "HEAD" ? READ : WRITE)
  );
}

type Window = { hits: number[] };

export class RateLimiter {
  private store = new Map<string, Window>();
  constructor(private now: () => number = Date.now) {}

  /** Records an attempt. Returns whether it's allowed and, if not, how long to wait. */
  hit(client: string, rule: Rule): { allowed: true; remaining: number } | { allowed: false; retryAfterSec: number } {
    const key = `${client}:${rule.bucket}`;
    const t = this.now();
    const w = this.store.get(key) ?? { hits: [] };
    w.hits = w.hits.filter((h) => t - h < rule.windowMs);
    if (w.hits.length >= rule.limit) {
      this.store.set(key, w);
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((w.hits[0] + rule.windowMs - t) / 1000)) };
    }
    w.hits.push(t);
    this.store.set(key, w);
    this.sweep(t);
    return { allowed: true, remaining: rule.limit - w.hits.length };
  }

  reset(client: string, rule: Rule) {
    this.store.delete(`${client}:${rule.bucket}`);
  }

  private lastSweep = 0;
  /** Drop idle windows now and then so memory stays bounded. */
  private sweep(t: number) {
    if (t - this.lastSweep < 60_000) return;
    this.lastSweep = t;
    for (const [k, w] of this.store) if (!w.hits.some((h) => t - h < STRICT_WINDOW_MS)) this.store.delete(k);
  }
}
