import { describe, expect, it } from "vitest";
import { IdempotencyStore, type StoredResponse } from "./idempotency";
import { RateLimiter, rateLimitEnabled, ruleFor } from "./rate-limit";

describe("rate limiting", () => {
  it("is off unless RATE_LIMIT_ENABLED=true", () => {
    expect(rateLimitEnabled({})).toBe(false);
    expect(rateLimitEnabled({ RATE_LIMIT_ENABLED: "false" })).toBe(false);
    expect(rateLimitEnabled({ RATE_LIMIT_ENABLED: "true" })).toBe(true);
  });

  it("applies the strict 5-attempt rule to sensitive actions", () => {
    expect(ruleFor("POST", "auth/login")).toMatchObject({ limit: 5, bucket: "login" });
    expect(ruleFor("POST", "kyc/liveness").limit).toBe(5);
    expect(ruleFor("POST", "wallets/abc-123/move").bucket).toBe("move-money");
    expect(ruleFor("GET", "wallets").bucket).toBe("read");
    expect(ruleFor("PATCH", "wallets/abc").bucket).toBe("write");
  });

  it("blocks the 6th attempt within the window and reports how long to wait", () => {
    let now = 1_000_000;
    const rl = new RateLimiter(() => now);
    const rule = ruleFor("POST", "auth/login");
    for (let i = 0; i < 5; i++) expect(rl.hit("ip:1", rule).allowed).toBe(true);
    const blocked = rl.hit("ip:1", rule);
    expect(blocked).toEqual({ allowed: false, retryAfterSec: 3 * 3600 });
    now += 60 * 60_000;
    expect(rl.hit("ip:1", rule)).toEqual({ allowed: false, retryAfterSec: 2 * 3600 });
  });

  it("allows again once the oldest attempt leaves the window", () => {
    let now = 0;
    const rl = new RateLimiter(() => now);
    const rule = ruleFor("POST", "kyc/identity/nigeria");
    for (let i = 0; i < 5; i++) rl.hit("u", rule);
    now += 3 * 60 * 60_000;
    expect(rl.hit("u", rule).allowed).toBe(true);
  });

  it("counts clients and actions separately", () => {
    const rl = new RateLimiter(() => 0);
    const login = ruleFor("POST", "auth/login");
    for (let i = 0; i < 5; i++) rl.hit("a", login);
    expect(rl.hit("b", login).allowed).toBe(true);
    expect(rl.hit("a", ruleFor("POST", "auth/signup")).allowed).toBe(true);
  });

  it("shares one counter across both KYC identity routes", () => {
    const rl = new RateLimiter(() => 0);
    for (let i = 0; i < 5; i++) rl.hit("u", ruleFor("POST", "kyc/identity/nigeria"));
    expect(rl.hit("u", ruleFor("POST", "kyc/identity/international")).allowed).toBe(false);
  });

  it("can be reset after a successful attempt", () => {
    const rl = new RateLimiter(() => 0);
    const rule = ruleFor("POST", "auth/login");
    for (let i = 0; i < 5; i++) rl.hit("u", rule);
    rl.reset("u", rule);
    expect(rl.hit("u", rule).allowed).toBe(true);
  });
});

const ok = (status = 200): StoredResponse => ({ status, headers: [], body: new TextEncoder().encode("{}").buffer });

describe("idempotency", () => {
  it("calls upstream once for concurrent duplicates and replays the result", async () => {
    const store = new IdempotencyStore(() => 0);
    let calls = 0;
    let release!: () => void;
    const fn = () => {
      calls++;
      return new Promise<StoredResponse>((r) => (release = () => r(ok(201))));
    };
    const first = store.run("u", "key-aaaaaaaaaaaaaaaa", "POST x", fn);
    const second = store.run("u", "key-aaaaaaaaaaaaaaaa", "POST x", fn);
    release();
    const [a, b] = await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(a).toMatchObject({ replayed: false, response: { status: 201 } });
    expect(b).toMatchObject({ replayed: true, response: { status: 201 } });
  });

  it("rejects reusing a key for a different request", async () => {
    const store = new IdempotencyStore(() => 0);
    await store.run("u", "k".repeat(16), "POST a", async () => ok());
    expect(await store.run("u", "k".repeat(16), "POST b", async () => ok())).toEqual({ conflict: true });
  });

  it("lets a 5xx be retried with the same key", async () => {
    const store = new IdempotencyStore(() => 0);
    let calls = 0;
    await store.run("u", "k".repeat(16), "POST a", async () => (calls++, ok(503)));
    await store.run("u", "k".repeat(16), "POST a", async () => (calls++, ok(200)));
    expect(calls).toBe(2);
  });

  it("expires entries after 10 minutes", async () => {
    let now = 0;
    const store = new IdempotencyStore(() => now);
    let calls = 0;
    const fn = async () => (calls++, ok());
    await store.run("u", "k".repeat(16), "POST a", fn);
    now += 10 * 60_000;
    await store.run("u", "k".repeat(16), "POST a", fn);
    expect(calls).toBe(2);
  });

  it("keeps different clients' keys apart", async () => {
    const store = new IdempotencyStore(() => 0);
    let calls = 0;
    const fn = async () => (calls++, ok());
    await store.run("a", "k".repeat(16), "POST a", fn);
    await store.run("b", "k".repeat(16), "POST a", fn);
    expect(calls).toBe(2);
  });
});
