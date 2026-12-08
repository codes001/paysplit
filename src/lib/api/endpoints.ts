import { api, download } from "./client";
import type * as T from "./types";

/** Normalise whatever list shape the API returns into Paginated<T>. */
export function toPage<I>(body: unknown, page = 1, limit = 10): T.Paginated<I> {
  if (Array.isArray(body)) return { items: body as I[], page, limit, total: body.length };
  const b = (body ?? {}) as Record<string, unknown>;
  const items = (b.items ?? b.data ?? b.results ?? b.rows ?? []) as I[];
  const meta = (b.meta ?? b.pagination ?? b) as Record<string, unknown>;
  return {
    items,
    page: Number(meta.page ?? page),
    limit: Number(meta.limit ?? limit),
    total: Number(meta.total ?? meta.totalItems ?? items.length),
    totalPages: meta.totalPages ? Number(meta.totalPages) : undefined,
  };
}

const list = <I>(path: string, query: Record<string, string | number | boolean | undefined> = {}) =>
  api<unknown>(path, { query }).then((b) => toPage<I>(b, Number(query.page ?? 1), Number(query.limit ?? 10)));

type PageQuery = { page?: number; limit?: number; search?: string };

export const auth = {
  signup: (b: { firstName: string; lastName: string; email: string }) =>
    api<unknown>("auth/signup", { method: "POST", body: b }),
  verifyEmail: (b: { email: string; code: string }) => api<unknown>("auth/email/verify", { method: "POST", body: b }),
  resendEmail: (email: string) =>
    api<{ resendAvailableInSeconds?: number }>("auth/email/resend", { method: "POST", body: { email } }),
  setPassword: (b: { password: string; confirmPassword: string }) =>
    api<T.AuthResult>("auth/password/set", { method: "POST", body: b }),
  login: (b: { email: string; password: string; rememberMe: boolean }) =>
    api<T.AuthResult>("auth/login", { method: "POST", body: b }),
  me: () => api<T.AuthResult>("auth/me"),
  logout: () => api<void>("auth/logout", { method: "POST" }),
  changePassword: (b: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    api<unknown>("auth/password/change", { method: "POST", body: b }),
  forgot: (email: string) => api<unknown>("auth/password/forgot", { method: "POST", body: { email } }),
  verifyResetCode: (b: { email: string; code: string }) =>
    api<unknown>("auth/password/verify-code", { method: "POST", body: b }),
  reset: (b: { email: string; newPassword: string }) => api<unknown>("auth/password/reset", { method: "POST", body: b }),
};

export const kyc = {
  countries: () => api<T.KycCountry[]>("kyc/countries"),
  status: () => api<T.KycStatus>("kyc/status"),
  profile: (b: { countryCode: T.CountryCode; phoneNumber: string }) =>
    api<unknown>("kyc/profile", { method: "PUT", body: b }),
  nigeria: (b: { method: T.IdentityMethod; idNumber: string }) =>
    api<unknown>("kyc/identity/nigeria", { method: "POST", body: b }),
  international: (form: FormData) => api<unknown>("kyc/identity/international", { method: "POST", body: form }),
  liveness: (form: FormData) => api<unknown>("kyc/liveness", { method: "POST", body: form }),
};

export const salaryAccount = {
  get: () => api<T.SalaryAccount>("salary-account"),
  addIdentity: (b: { method: T.IdentityMethod; idNumber: string }) =>
    api<unknown>("salary-account/identity", { method: "POST", body: b }),
  simulateCredit: (b: { amount: number; senderName: string; narration: string }) =>
    api<unknown>("salary-account/simulate-credit", { method: "POST", body: b }),
};

export const setup = {
  getIncome: () => api<T.Income | null>("setup/income"),
  putIncome: (b: T.Income) => api<unknown>("setup/income", { method: "PUT", body: b }),
  progress: () => api<T.SetupProgress>("setup/progress"),
};

export const categories = { list: () => api<T.Category[]>("categories") };

export const wallets = {
  list: () => api<unknown>("wallets").then((b) => toPage<T.Wallet>(b).items),
  accentColors: () => api<T.AccentColor[]>("wallets/accent-colors"),
  activity: (q: PageQuery & { direction?: "all" | "in" | "out" }) => list<T.Transaction>("wallets/activity", q),
  get: (id: string) => api<T.Wallet>(`wallets/${id}`),
  create: (b: { name: string; categoryId: string; accentColor: T.AccentColor; targetAmount: number | null }) =>
    api<T.Wallet>("wallets", { method: "POST", body: b }),
  update: (id: string, b: Partial<{ name: string; categoryId: string; accentColor: T.AccentColor; targetAmount: number | null }>) =>
    api<T.Wallet>(`wallets/${id}`, { method: "PATCH", body: b }),
  remove: (id: string) => api<void>(`wallets/${id}`, { method: "DELETE" }),
  transactions: (id: string, q: PageQuery & { filter?: "all" | "allocated" | "moved" }) =>
    list<T.Transaction>(`wallets/${id}/transactions`, q),
  moveToSalary: (id: string, amount: number) => api<unknown>(`wallets/${id}/move`, { method: "POST", body: { amount } }),
};

export const banks = { list: () => api<T.Bank[]>("banks") };

export const beneficiaries = {
  resolve: (b: { bankCode: string; accountNumber: string }) =>
    api<{ accountName: string }>("beneficiaries/resolve", { method: "POST", body: b }),
  list: (q: PageQuery & { status?: "all" | T.ActiveStatus }) => list<T.Beneficiary>("beneficiaries", q),
  get: (id: string) => api<T.Beneficiary>(`beneficiaries/${id}`),
  create: (b: { bankCode: string; accountNumber: string; categoryId: string; narration?: string }) =>
    api<T.Beneficiary>("beneficiaries", { method: "POST", body: b }),
  update: (id: string, b: Partial<{ categoryId: string; narration: string; status: T.ActiveStatus }>) =>
    api<T.Beneficiary>(`beneficiaries/${id}`, { method: "PATCH", body: b }),
  remove: (id: string) => api<void>(`beneficiaries/${id}`, { method: "DELETE" }),
  transactions: (id: string, q: PageQuery) => list<T.Transaction>(`beneficiaries/${id}/transactions`, q),
};

export type RuleInput = {
  name: string;
  priority: number;
  destinationType: T.DestinationType;
  walletId?: string;
  beneficiaryId?: string;
  method: T.AllocationMethod;
  value: number;
  status?: T.ActiveStatus;
};

export const splitRules = {
  summary: () => api<T.SplitRuleSummary>("split-rules/summary"),
  list: (q: PageQuery & { status?: "all" | T.ActiveStatus }) => list<T.SplitRule>("split-rules", q),
  get: (id: string) => api<T.SplitRule>(`split-rules/${id}`),
  create: (b: RuleInput) => api<unknown>("split-rules", { method: "POST", body: b }),
  update: (id: string, b: Partial<RuleInput>) => api<T.SplitRule>(`split-rules/${id}`, { method: "PATCH", body: b }),
  remove: (id: string) => api<void>(`split-rules/${id}`, { method: "DELETE" }),
};

export const splitRuns = {
  runNow: () => api<T.SplitRun>("split-runs", { method: "POST" }),
  list: (q: PageQuery) => list<T.SplitRun>("split-runs", q),
  get: (id: string) => api<T.SplitRun>(`split-runs/${id}`),
};

export type TxnQuery = PageQuery & {
  type?: "all" | T.TxnType;
  direction?: "all" | "in" | "out";
  status?: T.TxnStatus | "all";
  from?: string;
  to?: string;
};

export const transactions = {
  list: (q: TxnQuery) => list<T.Transaction>("transactions", q),
  get: (id: string) => api<T.Transaction>(`transactions/${id}`),
  exportCsv: (q: Omit<TxnQuery, "page" | "limit">) =>
    download("transactions/export", q, `paysplit-statement-${new Date().toISOString().slice(0, 10)}.csv`),
};

export const dashboard = {
  summary: () => api<T.DashboardSummary>("dashboard/summary"),
  cashFlow: (q: { from?: string; to?: string }) => api<T.CashFlowBucket[]>("dashboard/cash-flow", { query: q }),
};

export const notifications = {
  list: (q: PageQuery & { unreadOnly?: boolean }) =>
    api<unknown>("notifications", { query: q }).then((b) => ({
      ...toPage<T.Notification>(b, q.page, q.limit),
      unreadCount: Number((b as { unreadCount?: number })?.unreadCount ?? 0),
    })),
  read: (id: string) => api<void>(`notifications/${id}/read`, { method: "POST" }),
  readAll: () => api<void>("notifications/read-all", { method: "POST" }),
};

export const users = {
  profile: () => api<Record<string, unknown>>("users/me/profile"),
  update: (b: Partial<{ firstName: string; lastName: string; phoneNumber: string }>) =>
    api<T.User>("users/me", { method: "PATCH", body: b }),
  prefs: () => api<T.NotificationPrefs>("users/me/notification-preferences"),
  updatePrefs: (b: Partial<{ [K in keyof T.NotificationPrefs]: Partial<T.NotificationChannelPrefs> }>) =>
    api<T.NotificationPrefs>("users/me/notification-preferences", { method: "PUT", body: b }),
  uploadImage: (form: FormData) => api<{ profileImageUrl: string }>("users/me/profile-image", { method: "PUT", body: form }),
  removeImage: () => api<void>("users/me/profile-image", { method: "DELETE" }),
};
