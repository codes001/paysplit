/**
 * Split-rule maths and readers for the Split Rules page. Response shapes are
 * undocumented beyond field lists, so readers coerce and never throw.
 */
import type { Beneficiary, SplitRule, Wallet } from "../../lib/api/types";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
const num = (...v: unknown[]) => {
  for (const x of v) {
    const n = typeof x === "string" && x.trim() !== "" ? Number(x) : x;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return null;
};

export type RuleSummary = {
  baseline: number;
  allocated: number;
  remainder: number;
};

/** `GET /split-rules/summary` → baseline / allocated / remainder (kobo). Remainder is derived when missing. */
export function normaliseRuleSummary(raw: unknown): RuleSummary {
  const r = obj(raw) ?? {};
  const baseline = Math.round(
    num(r.monthlyBaseline, r.baseline, r.salary, r.monthlySalary) ?? 0,
  );
  const allocated = Math.round(num(r.totalAllocated, r.allocated) ?? 0);
  const remainder = Math.round(
    num(r.remainder, r.spendRemainder, r.unallocated) ??
      Math.max(0, baseline - allocated),
  );
  return { baseline, allocated, remainder };
}

/** What a rule takes from one salary, in kobo: the API's figure when present, otherwise computed. */
export function ruleAmount(rule: Partial<SplitRule>, baseline: number): number {
  const reported = num(rule.allocatedThisMonth);
  if (reported !== null && reported > 0) return Math.round(reported);
  const v = num(rule.value) ?? 0;
  if (rule.method === "percentage") return Math.floor((baseline * v) / 100);
  return Math.round(v);
}

/** Colours for the stacked allocation bar, in rule order (design: blue, cyan, black, navy, royal, light blue). */
export const SEGMENT_COLORS = [
  { fill: "#33a7f5", stripe: true },
  { fill: "#2ee6e6", stripe: false },
  { fill: "#141414", stripe: true },
  { fill: "#0e3d5c", stripe: false },
  { fill: "#1d3a9a", stripe: true },
  { fill: "#5cb9f7", stripe: true },
] as const;

export type Segment = {
  id: string;
  name: string;
  amount: number;
  percent: number;
  fill: string;
  stripe: boolean;
};

/** Active rules as bar segments (share of the baseline), in priority order. */
export function segments(
  rules: Partial<SplitRule>[],
  baseline: number,
): Segment[] {
  if (baseline <= 0) return [];
  return rules
    .filter((r) => r.status !== "paused")
    .slice()
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
    .map((r, i) => {
      const amount = ruleAmount(r, baseline);
      const c = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
      return {
        id: String(r.id),
        name: String(r.destinationName ?? r.name ?? "Rule"),
        amount,
        percent: (amount / baseline) * 100,
        fill: c.fill,
        stripe: c.stripe,
      };
    })
    .filter((s) => s.amount > 0);
}

/** The destination's own name ("Emergency Buffer", "Mrs. Funke Adebayo") — used in the bar legend. */
export function destinationName(
  rule: Partial<SplitRule> & Obj,
  wallets: Partial<Wallet>[],
  bens: Partial<Beneficiary>[],
): string {
  const dest = obj(rule.destination);
  if (rule.destinationType === "beneficiary") {
    const b = bens.find((x) => x.id === rule.beneficiaryId);
    return (
      (rule.destinationName as string | undefined) ??
      (dest?.accountName as string | undefined) ??
      b?.accountName ??
      "Beneficiary"
    );
  }
  const w = wallets.find((x) => x.id === rule.walletId);
  return (
    (rule.destinationName as string | undefined) ??
    (dest?.name as string | undefined) ??
    w?.name ??
    "Wallet"
  );
}

/** "Mrs. Funke Adebayo (GTBank)" or "Emergency Fund (wallet)" — the table's Destination column. */
export function destinationLabel(
  rule: Partial<SplitRule> & Obj,
  wallets: Partial<Wallet>[],
  bens: Partial<Beneficiary>[],
): string {
  const name = destinationName(rule, wallets, bens);
  if (rule.destinationType === "beneficiary") {
    const bank =
      (obj(rule.destination)?.bankName as string | undefined) ??
      bens.find((x) => x.id === rule.beneficiaryId)?.bankName;
    return bank ? `${name} (${bank})` : name;
  }
  return `${name} (wallet)`;
}

export type RunResult = {
  status: string;
  allocated: number | null;
  remainder: number | null;
  transfers: number;
  skipped: { name: string; reason: string }[];
};

/** `POST /split-runs` result (undocumented): status, totals and skipped rules with reasons. */
export function normaliseRun(raw: unknown): RunResult {
  const r = obj(obj(raw)?.run) ?? obj(raw) ?? {};
  const skipped = Array.isArray(r.skipped) ? r.skipped : [];
  return {
    status: String(r.status ?? "completed"),
    allocated: num(r.totalAllocated, r.allocated),
    remainder: num(r.remainder),
    transfers: Array.isArray(r.transactions)
      ? r.transactions.length
      : (num(r.transferCount) ?? 0),
    skipped: skipped.map((s) => {
      const o = obj(s) ?? {};
      return {
        name: String(o.ruleName ?? o.name ?? "A rule"),
        reason: String(o.reason ?? o.message ?? "Skipped"),
      };
    }),
  };
}
