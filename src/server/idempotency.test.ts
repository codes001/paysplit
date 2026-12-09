import { describe, expect, it } from "vitest";
import { IdempotencyStore, type StoredResponse } from "./idempotency";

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

  it.each([422, 429, 503])("never stores a %i: a retry goes back to the backend", async (status) => {
    const store = new IdempotencyStore(() => 0);
    let calls = 0;
    await store.run("u", "k".repeat(16), "POST a", async () => (calls++, ok(status)));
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
