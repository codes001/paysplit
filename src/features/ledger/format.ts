/**
 * Display helpers shared by every transaction table (Transactions, wallet
 * history, beneficiary transfers, dashboard activity). Response shapes are
 * undocumented, so each helper tolerates missing or oddly typed fields.
 */
import type { Transaction } from "../../lib/api/types";
import { formatNaira } from "../../lib/money";

export type TxnKind = "wallet" | "beneficiary" | "salary";

/** Wallet (blue), beneficiary transfer (red) or salary credit (green). */
export function txnKind(t: Partial<Transaction>): TxnKind {
  const type = String(t.type ?? "").toLowerCase();
  if (/salary|credit|inflow/.test(type)) return "salary";
  if (/beneficiar|payout|transfer_out/.test(type)) return "beneficiary";
  if (/wallet|allocation|move/.test(type)) return "wallet";
  return signedKobo(t) > 0 ? "salary" : "wallet";
}

export function signedKobo(t: Partial<Transaction>): number {
  const v = Number.isFinite(t.signedAmount) ? t.signedAmount : t.amount;
  return Math.round(Number(v) || 0);
}

/** "-₦850,000" for money out; "₦850,000" (no sign) for money in, as in the design. */
export function amountLabel(t: Partial<Transaction>): string {
  const k = signedKobo(t);
  return k < 0 ? `-${formatNaira(Math.abs(k))}` : formatNaira(k);
}

export const AMOUNT_COLOR: Record<TxnKind, string> = {
  wallet: "text-brand-700",
  beneficiary: "text-[#d92d20]",
  salary: "text-[#0f9523]",
};

export function txnName(t: Partial<Transaction>): string {
  const r = t as Record<string, unknown>;
  const pick = (...vals: unknown[]) => vals.find((v): v is string => typeof v === "string" && v.trim() !== "");
  return pick(t.destination, r.destinationName, t.description, r.narration, t.source, t.reference) ?? "Transaction";
}

export function txnCategory(t: Partial<Transaction>): string | null {
  const c = t.category;
  if (typeof c === "string" && c) return c;
  if (c && typeof c === "object" && typeof c.name === "string") return c.name;
  return txnKind(t) === "salary" ? "Salary" : null;
}

const lagos = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hour12: true });

/** "Nov 21, 2025 | 12:00PM" */
export function tableDateTime(iso: string | undefined): string {
  const d = iso ? lagos(iso) : null;
  return d ? `${dateFmt.format(d)} | ${timeFmt.format(d).replace(" ", "")}` : "—";
}

/** "Oct 25, 2026 at 09:00 AM" (details drawer) */
export function longDateTime(iso: string | undefined): string {
  const d = iso ? lagos(iso) : null;
  return d ? `${dateFmt.format(d)} at ${timeFmt.format(d)}` : "—";
}

/** "Nov, 21 2025" — the design's "Last Modified" style. */
export function modifiedDate(iso: string | undefined | null): string {
  const d = iso ? lagos(iso) : null;
  if (!d) return "—";
  const p = Object.fromEntries(dateFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.month}, ${p.day} ${p.year}`;
}

/** "Dec 23 2026" — wallet card "Created" style. */
export function createdDate(iso: string | undefined | null): string {
  const d = iso ? lagos(iso) : null;
  return d ? dateFmt.format(d).replace(",", "") : "—";
}

/** "Nov 25th" — next split date in the beneficiary table. */
export function dayMonth(d: Date): string {
  const day = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", day: "numeric" }).format(d));
  const month = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Lagos", month: "short" }).format(d);
  const s = day % 100 >= 11 && day % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${month} ${day}${s}`;
}

/** "*****4857" */
export const maskAccount = (n: string | null | undefined) => (n ? `*****${n.slice(-4)}` : "—");

/**
 * Page buttons: 1 2 3 4 5 … 10 (design), keeping the current page visible.
 * Returns numbers and "…" gaps.
 */
export function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "…", total];
  if (current >= total - 3) return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "…", current - 1, current, current + 1, "…", total];
}

/** Rule value as shown on "Linked Rule": "20%" or "₦30,000". */
export function ruleValue(rule: { method?: string; value?: unknown } | null | undefined): string {
  if (!rule) return "—";
  const v = Number(rule.value);
  if (!Number.isFinite(v)) return "—";
  return rule.method === "percentage" ? `${Number(v.toFixed(2))}%` : formatNaira(Math.round(v));
}

/** Goal progress 0–100 from balance and target (or the API's own figure). */
export function goalPercent(balance: number, target: number | null | undefined, apiValue?: number | null): number | null {
  if (typeof apiValue === "number" && Number.isFinite(apiValue)) return Math.max(0, Math.min(100, Math.round(apiValue <= 1 && apiValue > 0 && !target ? apiValue * 100 : apiValue)));
  if (!target || target <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((balance / target) * 100)));
}

/** CSV for the rows the user ticked (client-side; the server export covers whole filters). */
export function rowsToCsv(rows: Partial<Transaction>[]): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = ["Reference", "Destination", "Category", "Date", "Status", "Amount (NGN)"];
  const body = rows.map((t) =>
    [t.reference ?? "", txnName(t), txnCategory(t) ?? "", t.createdAt ?? "", t.status ?? "", (signedKobo(t) / 100).toFixed(2)].map((v) => esc(String(v))).join(","),
  );
  return [head.join(","), ...body].join("\n");
}
