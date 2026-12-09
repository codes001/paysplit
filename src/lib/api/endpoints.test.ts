/**
 * API contract tests: every endpoint function must send the request the
 * PaySplit API documents (method, path, query, body, idempotency key) through
 * the BFF at /api/ps/*, and read the responses back correctly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./client";
import * as api from "./endpoints";

type Sent = { url: string; method: string; headers: Record<string, string>; body: unknown };
let sent: Sent[] = [];
let reply: { status: number; body: unknown; headers?: Record<string, string> } = { status: 200, body: { success: true, data: {} } };

beforeEach(() => {
  sent = [];
  reply = { status: 200, body: { success: true, data: {} } };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const body = init.body instanceof FormData ? init.body : typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    sent.push({ url, method: init.method ?? "GET", headers: (init.headers ?? {}) as Record<string, string>, body });
    const text = reply.body === undefined ? "" : JSON.stringify(reply.body);
    return new Response(reply.status === 204 ? null : text, { status: reply.status, headers: reply.headers });
  });
});
afterEach(() => vi.unstubAllGlobals());

const last = () => sent[sent.length - 1];
const KEY = "key-1234567890abcdef";

/** [name, call, method, url, body?] — url includes the query string the BFF receives. */
const CASES: [string, () => Promise<unknown>, string, string, unknown?][] = [
  // Auth
  ["auth.signup", () => api.auth.signup({ firstName: "Paul", lastName: "Clarke", email: "p@x.co" }, KEY), "POST", "/api/ps/auth/signup", { firstName: "Paul", lastName: "Clarke", email: "p@x.co" }],
  ["auth.verifyEmail", () => api.auth.verifyEmail({ email: "p@x.co", code: "123456" }, KEY), "POST", "/api/ps/auth/email/verify", { email: "p@x.co", code: "123456" }],
  ["auth.setPassword", () => api.auth.setPassword({ password: "Secret@123", confirmPassword: "Secret@123" }, KEY), "POST", "/api/ps/auth/password/set", { password: "Secret@123", confirmPassword: "Secret@123" }],
  ["auth.login", () => api.auth.login({ email: "p@x.co", password: "Secret@123", rememberMe: true }, KEY), "POST", "/api/ps/auth/login", { email: "p@x.co", password: "Secret@123", rememberMe: true }],
  ["auth.me", () => api.auth.me(), "GET", "/api/ps/auth/me"],
  ["auth.changePassword", () => api.auth.changePassword({ currentPassword: "Old@1234", newPassword: "New@12345", confirmPassword: "New@12345" }, KEY), "POST", "/api/ps/auth/password/change", { currentPassword: "Old@1234", newPassword: "New@12345", confirmPassword: "New@12345" }],
  // KYC
  ["kyc.status", () => api.kyc.status(), "GET", "/api/ps/kyc/status"],
  // Setup
  ["setup.progress", () => api.setup.progress(), "GET", "/api/ps/setup/progress"],
  ["setup.putIncome", () => api.setup.putIncome({ employerName: "Talent Nation", monthlyAmount: 85_000_000, paydayDay: 28 }, KEY), "PUT", "/api/ps/setup/income", { employerName: "Talent Nation", monthlyAmount: 85_000_000, paydayDay: 28 }],
  // Wallets
  ["wallets.create", () => api.wallets.create({ name: "Trip", categoryId: "c1", accentColor: "green", targetAmount: null }, KEY), "POST", "/api/ps/wallets", { name: "Trip", categoryId: "c1", accentColor: "green", targetAmount: null }],
  ["wallets.get", () => api.wallets.get("w1"), "GET", "/api/ps/wallets/w1"],
  ["wallets.update", () => api.wallets.update("w1", { name: "Trip 2" }, KEY), "PATCH", "/api/ps/wallets/w1", { name: "Trip 2" }],
  ["wallets.remove", () => api.wallets.remove("w1", KEY), "DELETE", "/api/ps/wallets/w1"],
  ["wallets.activity", () => api.wallets.activity({ direction: "in", page: 2, limit: 10, search: "rent" }), "GET", "/api/ps/wallets/activity?direction=in&page=2&limit=10&search=rent"],
  ["wallets.transactions", () => api.wallets.transactions("w1", { filter: "moved", page: 1, limit: 10 }), "GET", "/api/ps/wallets/w1/transactions?filter=moved&page=1&limit=10"],
  ["wallets.moveToSalary (kobo)", () => api.wallets.moveToSalary("w1", 1_000_000, KEY), "POST", "/api/ps/wallets/w1/move", { amount: 1_000_000 }],
  // Beneficiaries
  ["beneficiaries.resolve", () => api.beneficiaries.resolve({ bankCode: "058", accountNumber: "0123456789" }), "POST", "/api/ps/beneficiaries/resolve", { bankCode: "058", accountNumber: "0123456789" }],
  ["beneficiaries.list", () => api.beneficiaries.list({ status: "paused", page: 1, limit: 10, search: "funke" }), "GET", "/api/ps/beneficiaries?status=paused&page=1&limit=10&search=funke"],
  ["beneficiaries.create", () => api.beneficiaries.create({ bankCode: "058", accountNumber: "0123456789", categoryId: "c1" }, KEY), "POST", "/api/ps/beneficiaries", { bankCode: "058", accountNumber: "0123456789", categoryId: "c1" }],
  ["beneficiaries.update (pause)", () => api.beneficiaries.update("b1", { status: "paused" }, KEY), "PATCH", "/api/ps/beneficiaries/b1", { status: "paused" }],
  ["beneficiaries.remove", () => api.beneficiaries.remove("b1", KEY), "DELETE", "/api/ps/beneficiaries/b1"],
  ["beneficiaries.transactions", () => api.beneficiaries.transactions("b1", { page: 3, limit: 10 }), "GET", "/api/ps/beneficiaries/b1/transactions?page=3&limit=10"],
  // Split rules + runs
  ["splitRules.summary", () => api.splitRules.summary(), "GET", "/api/ps/split-rules/summary"],
  ["splitRules.list", () => api.splitRules.list({ status: "active", page: 1, limit: 10, search: "rent" }), "GET", "/api/ps/split-rules?status=active&page=1&limit=10&search=rent"],
  [
    "splitRules.create (percentage as percent)",
    () => api.splitRules.create({ name: "Tax", priority: 2, destinationType: "wallet", walletId: "w1", method: "percentage", value: 15, status: "active" }, KEY),
    "POST",
    "/api/ps/split-rules",
    { name: "Tax", priority: 2, destinationType: "wallet", walletId: "w1", method: "percentage", value: 15, status: "active" },
  ],
  ["splitRules.update (pause)", () => api.splitRules.update("r1", { status: "paused" }, KEY), "PATCH", "/api/ps/split-rules/r1", { status: "paused" }],
  ["splitRules.update (method+value together)", () => api.splitRules.update("r1", { method: "fixed", value: 5_000_000 }, KEY), "PATCH", "/api/ps/split-rules/r1", { method: "fixed", value: 5_000_000 }],
  ["splitRules.remove", () => api.splitRules.remove("r1", KEY), "DELETE", "/api/ps/split-rules/r1"],
  ["splitRuns.runNow (no body)", () => api.splitRuns.runNow(KEY), "POST", "/api/ps/split-runs"],
  ["splitRuns.list", () => api.splitRuns.list({ page: 1, limit: 10 }), "GET", "/api/ps/split-runs?page=1&limit=10"],
  // Transactions + dashboard
  ["transactions.list", () => api.transactions.list({ type: "beneficiary", page: 2, limit: 10, search: "PAY-1" }), "GET", "/api/ps/transactions?type=beneficiary&page=2&limit=10&search=PAY-1"],
  ["transactions.get", () => api.transactions.get("tx1"), "GET", "/api/ps/transactions/tx1"],
  ["dashboard.summary", () => api.dashboard.summary(), "GET", "/api/ps/dashboard/summary"],
  ["dashboard.cashFlow", () => api.dashboard.cashFlow({ from: "2026-12-01", to: "2026-12-09" }), "GET", "/api/ps/dashboard/cash-flow?from=2026-12-01&to=2026-12-09"],
  ["notifications.list", () => api.notifications.list({ limit: 3, page: 1 }), "GET", "/api/ps/notifications?limit=3&page=1"],
  // Profile
  ["users.profile", () => api.users.profile(), "GET", "/api/ps/users/me/profile"],
  ["users.update", () => api.users.update({ phoneNumber: "+2348034567890" }, KEY), "PATCH", "/api/ps/users/me", { phoneNumber: "+2348034567890" }],
  ["users.prefs", () => api.users.prefs(), "GET", "/api/ps/users/me/notification-preferences"],
  ["users.updatePrefs (partial)", () => api.users.updatePrefs({ sms: { splitCompleted: false } }, KEY), "PUT", "/api/ps/users/me/notification-preferences", { sms: { splitCompleted: false } }],
  ["users.removeImage", () => api.users.removeImage(KEY), "DELETE", "/api/ps/users/me/profile-image"],
  ["salaryAccount.get", () => api.salaryAccount.get(), "GET", "/api/ps/salary-account"],
];

describe("every endpoint sends the documented request", () => {
  it.each(CASES)("%s", async (_name, call, method, url, body) => {
    await call();
    expect(last().method).toBe(method);
    expect(last().url).toBe(url);
    if (body === undefined) expect(last().body).toBeUndefined();
    else expect(last().body).toEqual(body);
  });

  it("sends the idempotency key on writes and JSON content type with a body", async () => {
    await api.wallets.create({ name: "X", categoryId: "c", accentColor: "blue", targetAmount: 1 }, KEY);
    expect(last().headers["idempotency-key"]).toBe(KEY);
    expect(last().headers["content-type"]).toBe("application/json");
  });

  it("leaves 'all' filters out (the API's default)", async () => {
    await api.transactions.list({ type: "all", page: 1, limit: 10 });
    expect(last().url).toBe("/api/ps/transactions?page=1&limit=10");
  });

  it("uploads the profile photo as multipart with field 'image'", async () => {
    const form = new FormData();
    form.append("image", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), "me.png");
    await api.users.uploadImage(form, KEY);
    expect(last().method).toBe("PUT");
    expect(last().url).toBe("/api/ps/users/me/profile-image");
    expect(last().body).toBeInstanceOf(FormData);
    expect((last().body as FormData).get("image")).toBeTruthy();
    expect(last().headers["content-type"]).toBeUndefined(); // the browser sets the multipart boundary
  });
});

describe("responses are read correctly", () => {
  it("unwraps { success, data } envelopes", async () => {
    reply = { status: 200, body: { success: true, data: { id: "w1", name: "Trip" } } };
    expect(await api.wallets.get("w1")).toEqual({ id: "w1", name: "Trip" });
  });

  it("normalises lists from arrays and paginated envelopes", async () => {
    reply = { status: 200, body: { success: true, data: [{ id: "a" }, { id: "b" }] } };
    expect(await api.transactions.list({ page: 1, limit: 10 })).toMatchObject({ items: [{ id: "a" }, { id: "b" }], total: 2 });
    reply = { status: 200, body: { success: true, data: { items: [{ id: "a" }], meta: { total: 25, page: 2, limit: 10, totalPages: 3 } } } };
    expect(await api.transactions.list({ page: 2, limit: 10 })).toMatchObject({ total: 25, page: 2, totalPages: 3 });
  });

  it("reads the bell's unreadCount", async () => {
    reply = { status: 200, body: { items: [], unreadCount: 4, total: 0 } };
    expect((await api.notifications.list({ limit: 1 })).unreadCount).toBe(4);
  });

  it("treats 204 as no content", async () => {
    reply = { status: 204, body: undefined };
    await expect(api.wallets.remove("w1")).resolves.toBeUndefined();
  });
});

describe("errors keep the backend's code and message", () => {
  const fail = async (call: () => Promise<unknown>) => {
    try {
      await call();
    } catch (e) {
      return e as ApiError;
    }
    throw new Error("expected the call to fail");
  };

  it("domain errors (409 / 422)", async () => {
    reply = { status: 409, body: { statusCode: 409, code: "WALLET_NAME_TAKEN", message: "You already have a wallet with this name." } };
    const e = await fail(() => api.wallets.create({ name: "X", categoryId: "c", accentColor: "blue", targetAmount: null }));
    expect(e).toBeInstanceOf(ApiError);
    expect([e.status, e.code, e.message]).toEqual([409, "WALLET_NAME_TAKEN", "You already have a wallet with this name."]);
  });

  it("validation arrays become field errors", async () => {
    reply = { status: 400, body: { statusCode: 400, message: ["paydayDay must not be greater than 31", "employerName should not be empty"], error: "Bad Request" } };
    const e = await fail(() => api.setup.putIncome({ employerName: "", monthlyAmount: 1, paydayDay: 40 }));
    expect(e.fieldErrors).toMatchObject({ paydayDay: "paydayDay must not be greater than 31", employerName: "employerName should not be empty" });
  });

  it("rate limits carry Retry-After", async () => {
    reply = { status: 429, body: { code: "ATTEMPTS_EXCEEDED", message: "Daily attempt limit reached." }, headers: { "retry-after": "10800" } };
    const e = await fail(() => api.kyc.status());
    expect(e.isRateLimited).toBe(true);
    expect(e.retryAfterSeconds).toBe(10800);
  });

  it("a 401 on a normal call means the session ended; on auth/* it's bad credentials", async () => {
    reply = { status: 401, body: { message: "Unauthorized" } };
    expect((await fail(() => api.wallets.get("w1"))).isSessionExpired).toBe(true);
    reply = { status: 401, body: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } };
    expect((await fail(() => api.auth.login({ email: "a@b.co", password: "x", rememberMe: false }))).isSessionExpired).toBe(false);
  });

  it("network failures become a friendly offline error", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    const e = await fail(() => api.auth.me());
    expect([e.status, e.code, e.isNetwork]).toEqual([0, "NETWORK_ERROR", true]);
  });
});
