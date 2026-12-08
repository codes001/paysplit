"use client";

import { useQuery } from "@tanstack/react-query";
import * as api from "./api/endpoints";

/** Central query keys so invalidation after a mutation is predictable. */
export const qk = {
  me: ["me"] as const,
  kycStatus: ["kyc", "status"] as const,
  kycCountries: ["kyc", "countries"] as const,
  salaryAccount: ["salary-account"] as const,
  income: ["setup", "income"] as const,
  setupProgress: ["setup", "progress"] as const,
  categories: ["categories"] as const,
  banks: ["banks"] as const,
  wallets: ["wallets"] as const,
  wallet: (id: string) => ["wallets", id] as const,
  walletTxns: (id: string, q: object) => ["wallets", id, "transactions", q] as const,
  walletActivity: (q: object) => ["wallets", "activity", q] as const,
  beneficiaries: (q: object = {}) => ["beneficiaries", q] as const,
  beneficiary: (id: string) => ["beneficiaries", "detail", id] as const,
  beneficiaryTxns: (id: string, q: object) => ["beneficiaries", "detail", id, "transactions", q] as const,
  rules: (q: object = {}) => ["split-rules", q] as const,
  rule: (id: string) => ["split-rules", "detail", id] as const,
  rulesSummary: ["split-rules", "summary"] as const,
  runs: (q: object = {}) => ["split-runs", q] as const,
  run: (id: string) => ["split-runs", "detail", id] as const,
  txns: (q: object) => ["transactions", q] as const,
  txn: (id: string) => ["transactions", "detail", id] as const,
  dashboard: ["dashboard", "summary"] as const,
  cashFlow: (q: object) => ["dashboard", "cash-flow", q] as const,
  notifications: (q: object = {}) => ["notifications", q] as const,
  profile: ["users", "profile"] as const,
  prefs: ["users", "prefs"] as const,
};

/** After any money movement, these views may all be stale. */
export const MONEY_KEYS = [["dashboard"], ["wallets"], ["transactions"], ["split-runs"], ["split-rules"], ["salary-account"], ["beneficiaries"]];

export const useMe = () => useQuery({ queryKey: qk.me, queryFn: api.auth.me, staleTime: 60_000 });
export const useSalaryAccount = () => useQuery({ queryKey: qk.salaryAccount, queryFn: api.salaryAccount.get });
export const useKycStatus = () => useQuery({ queryKey: qk.kycStatus, queryFn: api.kyc.status });
export const useCategories = () =>
  useQuery({ queryKey: qk.categories, queryFn: api.categories.list, staleTime: Infinity });
export const useBanks = () => useQuery({ queryKey: qk.banks, queryFn: api.banks.list, staleTime: 60 * 60_000 });
export const useWallets = () => useQuery({ queryKey: qk.wallets, queryFn: api.wallets.list });
export const useSetupProgress = () => useQuery({ queryKey: qk.setupProgress, queryFn: api.setup.progress });
export const useUnreadCount = () =>
  useQuery({
    queryKey: qk.notifications({ unreadOnly: true, limit: 1 }),
    queryFn: () => api.notifications.list({ unreadOnly: true, limit: 1 }),
    refetchInterval: 60_000,
    select: (d) => d.unreadCount,
  });

/** True once KYC is approved — UI gating only; the API enforces it for real. */
export function isKycApproved(status?: string | null) {
  return (status ?? "").toLowerCase() === "approved";
}
