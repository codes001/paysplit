/**
 * Reader for `GET /users/me/profile`: "user, account ID, member since, tier,
 * account details, income, notification preferences" (shape undocumented).
 * Accepts nested or flat fields and never throws.
 */
import type { NotificationChannelPrefs, NotificationPrefs } from "../../lib/api/types";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const str = (...v: unknown[]) => {
  for (const x of v) if (typeof x === "string" && x.trim()) return x;
  for (const x of v) if (typeof x === "number" && Number.isFinite(x)) return String(x);
  return null;
};

export const PREF_KEYS: (keyof NotificationChannelPrefs)[] = ["salaryReceived", "splitCompleted", "transferUpdates", "accountUpdates"];
export const CHANNELS: (keyof NotificationPrefs)[] = ["push", "sms", "email"];

export type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  countryCode: string | null;
  image: string | null;
  tier: string;
  accountId: string | null;
  memberSince: string | null;
  account: { number: string | null; name: string | null; bank: string | null };
  income: { employerName: string; monthlyAmount: number; paydayDay: number } | null;
  prefs: NotificationPrefs | null;
  passwordUpdatedAt: string | null;
};

export function normalisePrefs(raw: unknown): NotificationPrefs | null {
  const r = obj(raw);
  if (!r) return null;
  const out = {} as NotificationPrefs;
  let any = false;
  for (const ch of CHANNELS) {
    const c = obj(r[ch]) ?? {};
    out[ch] = {} as NotificationChannelPrefs;
    for (const k of PREF_KEYS) {
      if (typeof c[k] === "boolean") any = true;
      out[ch][k] = c[k] === true;
    }
  }
  return any ? out : null;
}

export function normaliseProfile(raw: unknown, fallback: { user?: Obj | null } = {}): Profile {
  const r = obj(raw) ?? {};
  const u = obj(r.user) ?? (typeof r.firstName === "string" ? r : null) ?? fallback.user ?? {};
  const acct = obj(r.accountDetails) ?? obj(r.account) ?? obj(r.salaryAccount) ?? {};
  const inc = obj(r.income);
  const amount = Number(inc?.monthlyAmount);
  const payday = Number(inc?.paydayDay);
  const tier = str(r.tier, u.tier) ?? "1";
  return {
    firstName: str(u.firstName) ?? "",
    lastName: str(u.lastName) ?? "",
    email: str(u.email) ?? "",
    phone: str(u.phoneNumber, u.phone),
    countryCode: str(u.countryCode),
    image: str(u.profileImageUrl, r.profileImageUrl),
    tier: /^tier/i.test(tier) ? tier.replace(/^tier\s*/i, "") : tier,
    accountId: str(r.accountId, u.accountId),
    memberSince: str(r.memberSince, u.createdAt, r.createdAt),
    account: { number: str(acct.accountNumber), name: str(acct.accountName), bank: str(acct.bankName) },
    income:
      inc && Number.isSafeInteger(amount) && amount > 0 && Number.isInteger(payday) && payday >= 1 && payday <= 31
        ? { employerName: str(inc.employerName) ?? "", monthlyAmount: amount, paydayDay: payday }
        : null,
    prefs: normalisePrefs(r.notificationPreferences ?? r.preferences ?? r.notifications),
    passwordUpdatedAt: str(r.passwordUpdatedAt, u.passwordUpdatedAt, r.passwordChangedAt),
  };
}

/** "January 2024" (member since). */
export function monthYear(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { timeZone: "Africa/Lagos", month: "long", year: "numeric" });
}

/** "24.04.2024" (password last updated, design style). */
export function dottedDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.day}.${p.month}.${p.year}`;
}

/** Split a stored E.164 number into the dial code we know about and the local part. */
export function splitPhone(phone: string | null, dialCodes: string[]): { dial: string | null; local: string } {
  if (!phone) return { dial: null, local: "" };
  const clean = phone.replace(/\s+/g, "");
  const dial = [...dialCodes].sort((a, b) => b.length - a.length).find((d) => clean.startsWith(d));
  return dial ? { dial, local: clean.slice(dial.length) } : { dial: null, local: clean.replace(/^\+/, "") };
}
