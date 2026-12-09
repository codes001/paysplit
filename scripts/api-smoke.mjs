#!/usr/bin/env node
/**
 * Live API check against the real PaySplit backend.
 *
 *   PAYSPLIT_TEST_EMAIL=you@x.co PAYSPLIT_TEST_PASSWORD='…' npm run test:api
 *   npm run test:api -- --write      # also create → read → edit → delete a test wallet
 *
 * Reads PAYSPLIT_API_URL from the environment or .env. Read-only by default.
 * For every endpoint the app uses it checks the status and that the fields
 * the UI reads are present, and prints the top-level keys it actually got —
 * so any mismatch with the (undocumented) response shapes shows up at once.
 * Exits non-zero if any check fails. Never prints the token.
 */
import { readFileSync } from "node:fs";

function env(name) {
  if (process.env[name]) return process.env[name];
  try {
    const line = readFileSync(new URL("../.env", import.meta.url), "utf8")
      .split("\n")
      .find((l) => l.startsWith(`${name}=`));
    return line
      ?.slice(name.length + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
  } catch {
    return undefined;
  }
}

const BASE = env("PAYSPLIT_API_URL")?.replace(/\/+$/, "");
const EMAIL = env("PAYSPLIT_TEST_EMAIL");
const PASSWORD = env("PAYSPLIT_TEST_PASSWORD");
const WRITE = process.argv.includes("--write");
if (!BASE || !EMAIL || !PASSWORD) {
  console.error(
    "Set PAYSPLIT_API_URL, PAYSPLIT_TEST_EMAIL and PAYSPLIT_TEST_PASSWORD (in the environment or .env).",
  );
  process.exit(2);
}

let token = "";
let failed = 0;
const unwrap = (b) =>
  b &&
  typeof b === "object" &&
  "data" in b &&
  ("success" in b || "statusCode" in b)
    ? b.data
    : b;
const keysOf = (v) =>
  Array.isArray(v)
    ? `[${v.length} items]${v[0] && typeof v[0] === "object" ? ` of {${Object.keys(v[0]).join(", ")}}` : ""}`
    : v && typeof v === "object"
      ? `{${Object.keys(v).join(", ")}}`
      : JSON.stringify(v);
const listItems = (v) =>
  Array.isArray(v)
    ? v
    : Array.isArray(v?.items)
      ? v.items
      : Array.isArray(v?.data)
        ? v.data
        : null;

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(`${BASE}/api/v1/${path}`, {
      method,
      headers: {
        accept: "application/json",
        ...(body ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return {
      status: 0,
      data: null,
      raw: `network error: ${e.cause?.code ?? e.message}`,
    };
  }
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, data: unwrap(json), raw: json };
}

/** One check: request, expected status, and fields that must exist (dot paths; "items[]" = list). */
async function check(
  label,
  method,
  path,
  { body, status = [200, 201], expect = [], list = false } = {},
) {
  const r = await call(method, path, body);
  const ok = [status].flat().includes(r.status);
  const target = list ? (listItems(r.data)?.[0] ?? null) : r.data;
  const missing =
    ok && target
      ? expect.filter(
          (f) =>
            f
              .split(".")
              .reduce((o, k) => (o == null ? undefined : o[k]), target) ===
            undefined,
        )
      : [];
  const pass =
    ok && (list ? listItems(r.data) !== null : true) && missing.length === 0;
  if (!pass) failed++;
  const note = !ok
    ? `HTTP ${r.status} ${JSON.stringify(r.raw ?? "").slice(0, 160)}`
    : missing.length
      ? `missing: ${missing.join(", ")}`
      : "";
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${method.padEnd(6)} ${path.padEnd(42)} ${note}`,
  );
  console.log(`      got ${keysOf(r.data)}`);
  return r;
}

console.log(`PaySplit API check → ${BASE}\n`);
const login = await call("POST", "auth/login", {
  email: EMAIL,
  password: PASSWORD,
  rememberMe: false,
});
token =
  login.data?.accessToken ??
  login.data?.token ??
  login.data?.access_token ??
  "";
if (!token) {
  console.log(
    `FAIL  POST   auth/login  HTTP ${login.status} ${login.status ? "(no token in response)" : login.raw}`,
  );
  process.exit(1);
}
console.log(
  "PASS  POST   auth/login                                 (token received)\n",
);

await check("me", "GET", "auth/me", {
  expect: ["user.firstName", "user.email"],
});
await check("profile", "GET", "users/me/profile");
await check("prefs", "GET", "users/me/notification-preferences", {
  expect: ["email"],
});
await check("kyc", "GET", "kyc/status", { expect: ["status"] });
await check("salary account", "GET", "salary-account", { expect: ["status"] });
await check("setup progress", "GET", "setup/progress", {
  expect: ["setupChecklist"],
});
await check("income", "GET", "setup/income");
await check("categories", "GET", "categories", {
  list: true,
  expect: ["id", "name"],
});
await check("banks", "GET", "banks", { list: true, expect: ["code", "name"] });
await check("dashboard", "GET", "dashboard/summary");
await check("cash flow", "GET", "dashboard/cash-flow");
await check("notifications", "GET", "notifications?limit=3");
await check("transactions", "GET", "transactions?limit=5");
await check("wallet activity", "GET", "wallets/activity?limit=5");
const wallets = await check("wallets", "GET", "wallets");
await check("beneficiaries", "GET", "beneficiaries?limit=5");
await check("rules summary", "GET", "split-rules/summary", {
  expect: ["monthlyBaseline", "totalAllocated", "remainder"],
});
await check("rules", "GET", "split-rules?limit=5");
await check("split runs", "GET", "split-runs?limit=5");

const firstWallet = listItems(wallets.data)?.[0];
if (firstWallet?.id) {
  await check("wallet detail", "GET", `wallets/${firstWallet.id}`);
  await check(
    "wallet history",
    "GET",
    `wallets/${firstWallet.id}/transactions?limit=5`,
  );
}

if (WRITE) {
  console.log("\n--write: wallet round trip");
  const cats = listItems((await call("GET", "categories")).data) ?? [];
  const created = await check("create wallet", "POST", "wallets", {
    body: {
      name: `API check ${Date.now()}`,
      categoryId: cats[0]?.id,
      accentColor: "teal",
      targetAmount: null,
    },
    expect: ["id"],
  });
  const id = created.data?.id ?? created.data?.wallet?.id;
  if (id) {
    await check("read wallet", "GET", `wallets/${id}`);
    await check("edit wallet", "PATCH", `wallets/${id}`, {
      body: { targetAmount: 100000 },
    });
    await check("delete wallet", "DELETE", `wallets/${id}`, {
      status: [200, 204],
    });
  }
}

console.log(`\n${failed ? `${failed} check(s) failed` : "All checks passed"}`);
process.exit(failed ? 1 : 0);
