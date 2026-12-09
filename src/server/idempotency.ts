/**
 * Idempotency for writes through the BFF.
 *
 * The browser sends an `Idempotency-Key` (a UUID per user intent, reused if the
 * same action is retried). For a given client + key:
 *  - while the first request is in flight, duplicates wait for it and get the same response;
 *  - once it succeeds, duplicates within 10 minutes get that response replayed,
 *    so the action can't be performed twice;
 *  - failures are not stored: retrying asks the backend again, so its own errors
 *    and rate limits (429 + Retry-After) always come from the backend.
 *
 * So a double-click, a flaky network retry or two open tabs can't submit the
 * same KYC document or move the same money twice. The key is also forwarded
 * upstream in case the API honours it. In-memory, like the rate limiter.
 */

export type StoredResponse = { status: number; headers: [string, string][]; body: ArrayBuffer | null };

const TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 5_000;
export const KEY_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

type Entry = { fingerprint: string; at: number; result: Promise<StoredResponse> };

export class IdempotencyStore {
  private entries = new Map<string, Entry>();
  constructor(private now: () => number = Date.now) {}

  /**
   * Runs `fn` once per (client, key). `fingerprint` identifies the request
   * (method + path + body hash); reusing a key for a different request is rejected.
   */
  async run(
    client: string,
    key: string,
    fingerprint: string,
    fn: () => Promise<StoredResponse>,
  ): Promise<{ replayed: boolean; response: StoredResponse } | { conflict: true }> {
    const id = `${client}:${key}`;
    const t = this.now();
    const existing = this.entries.get(id);
    if (existing && t - existing.at < TTL_MS) {
      if (existing.fingerprint !== fingerprint) return { conflict: true };
      return { replayed: true, response: await existing.result };
    }

    const result = fn();
    this.entries.set(id, { fingerprint, at: t, result });
    this.evict(t);
    try {
      const response = await result;
      // Only successes are final; any failure can be retried against the backend.
      if (response.status < 200 || response.status >= 300) this.entries.delete(id);
      return { replayed: false, response };
    } catch (err) {
      this.entries.delete(id);
      throw err;
    }
  }

  private evict(t: number) {
    if (this.entries.size <= MAX_ENTRIES) {
      for (const [k, e] of this.entries) if (t - e.at >= TTL_MS) this.entries.delete(k);
      return;
    }
    // Over capacity: drop oldest first.
    const sorted = [...this.entries].sort((a, b) => a[1].at - b[1].at);
    for (const [k] of sorted.slice(0, sorted.length - MAX_ENTRIES)) this.entries.delete(k);
  }
}

export async function sha256Hex(data: ArrayBuffer | string): Promise<string> {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
