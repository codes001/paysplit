/**
 * Readers for wallet / beneficiary responses (shapes undocumented): accept a
 * bare object or `{ wallet | beneficiary, rule }`, coerce numbers, never throw.
 */
import type { Beneficiary, SplitRule, Wallet } from "../../lib/api/types";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const kobo = (...v: unknown[]) => {
  for (const x of v) {
    const n = typeof x === "string" && x.trim() !== "" ? Number(x) : x;
    if (typeof n === "number" && Number.isFinite(n)) return Math.round(n);
  }
  return null;
};

export type WalletView = Wallet & { categoryName: string | null; totalAllocated: number; totalMovedBack: number; ruleView: SplitRule | null };

export function normaliseWallet(raw: unknown): WalletView | null {
  const r = obj(raw);
  if (!r) return null;
  const w = obj(r.wallet) ?? r;
  if (typeof w.id !== "string") return null;
  const cat = obj(w.category);
  const rule = obj(r.rule) ?? obj(w.rule) ?? obj(w.linkedRule) ?? obj(r.linkedRule);
  return {
    ...(w as unknown as Wallet),
    name: String(w.name ?? "Wallet"),
    balance: kobo(w.balance, w.availableBalance, r.availableBalance) ?? 0,
    targetAmount: kobo(w.targetAmount, w.target),
    goalProgress: kobo(w.goalProgress, w.progress, w.goalPercent),
    totalAllocated: kobo(w.totalAllocated, r.totalAllocated, w.allocated) ?? 0,
    totalMovedBack: kobo(w.totalMovedBack, r.totalMovedBack, w.movedBack) ?? 0,
    categoryName: typeof cat?.name === "string" ? cat.name : typeof w.categoryName === "string" ? w.categoryName : null,
    ruleView: rule && typeof rule.id === "string" ? (rule as unknown as SplitRule) : null,
  };
}

export type BeneficiaryView = Beneficiary & { categoryName: string | null; totalAllocated: number; ruleView: SplitRule | null };

export function normaliseBeneficiary(raw: unknown): BeneficiaryView | null {
  const r = obj(raw);
  if (!r) return null;
  const b = obj(r.beneficiary) ?? r;
  if (typeof b.id !== "string") return null;
  const cat = obj(b.category);
  const rule = obj(r.rule) ?? obj(b.rule) ?? obj(b.linkedRule) ?? obj(r.linkedRule);
  return {
    ...(b as unknown as Beneficiary),
    accountName: String(b.accountName ?? b.name ?? "Beneficiary"),
    accountNumber: String(b.accountNumber ?? ""),
    bankName: String(b.bankName ?? obj(b.bank)?.name ?? ""),
    status: b.status === "paused" ? "paused" : "active",
    totalAllocated: kobo(b.totalAllocated, r.totalAllocated) ?? 0,
    categoryName: typeof cat?.name === "string" ? cat.name : typeof b.categoryName === "string" ? b.categoryName : null,
    ruleView: rule && typeof rule.id === "string" ? (rule as unknown as SplitRule) : null,
  };
}

/** The rule pointing at this wallet / beneficiary, from the rules list (fallback when detail has none). */
export function findRule(rules: SplitRule[] | undefined, dest: { walletId?: string; beneficiaryId?: string }): SplitRule | null {
  return (
    rules?.find((r) => (dest.walletId && r.walletId === dest.walletId) || (dest.beneficiaryId && r.beneficiaryId === dest.beneficiaryId)) ?? null
  );
}
