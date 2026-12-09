/**
 * Turns the dashboard API responses into the numbers the screen shows.
 *
 * None of these responses are documented beyond a one-line summary, so every
 * reader here accepts the likely field names and never throws: a missing or
 * oddly shaped value becomes `null` and the UI shows a dash or an empty state.
 */

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);

/** First value that is a finite number (numeric strings allowed), from a list of candidates. */
function num(...values: unknown[]): number | null {
  for (const v of values) {
    const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return null;
}
/** Kobo amounts are integers; round defensively so formatting can never throw. */
const kobo = (...values: unknown[]) => {
  const n = num(...values);
  return n === null ? null : Math.round(n);
};
const str = (...values: unknown[]) => {
  for (const v of values) if (typeof v === "string" && v.trim()) return v;
  return null;
};
const pick = (o: Obj | null, ...keys: string[]) => keys.map((k) => o?.[k]);

export type Summary = {
  balance: number | null;
  accountNumber: string | null;
  accountName: string | null;
  allocation: { amount: number | null; activeRules: number | null; percentOfSalary: number | null };
  wallets: { total: number | null; active: number | null; withTarget: number | null };
  nextRun: { date: string | null; fundStatus: "available" | "unavailable" | null };
  partition: { salary: number | null; wallets: number | null; beneficiaries: number | null; remaining: number | null };
};

export function normaliseSummary(raw: unknown): Summary {
  const r = obj(raw) ?? {};
  const acct = obj(r.salaryAccount) ?? obj(r.account);
  const alloc = obj(r.splitAllocation) ?? obj(r.allocation);
  const wal = obj(r.wallets) ?? obj(r.walletSummary) ?? obj(r.totalInWallets);
  const next = obj(r.nextSplitRun) ?? obj(r.nextRun) ?? obj(r.expectedNextSplitRun);
  const part = obj(r.partition) ?? obj(r.salaryPartition);

  const salary = kobo(...pick(part, "salary", "monthlyBaseline", "monthlyAmount", "total"), r.monthlyBaseline, r.monthlySalary);
  const allocated = kobo(...pick(alloc, "amount", "total", "totalAllocated", "allocated"), r.totalAllocated, r.splitAllocation);
  const toWallets = kobo(...pick(part, "wallets", "toWallets", "walletsAmount", "walletTotal"));
  const toBens = kobo(...pick(part, "beneficiaries", "toBeneficiaries", "beneficiariesAmount", "beneficiaryTotal"));
  const remaining = kobo(...pick(part, "remaining", "remainder", "unallocated"), salary !== null && allocated !== null ? salary - allocated : null);

  let pct = num(...pick(alloc, "percentOfSalary", "percent", "percentage"));
  if (pct === null && salary && allocated !== null) pct = (allocated / salary) * 100;

  const rawStatus = (str(...pick(next, "fundStatus", "fundsStatus", "status"), r.fundStatus) ?? "").toLowerCase();
  const sufficient = next?.sufficientFunds ?? next?.fundsAvailable;
  const fundStatus =
    typeof sufficient === "boolean"
      ? sufficient
        ? "available"
        : "unavailable"
      : /unavail|insufficient|short/.test(rawStatus)
        ? "unavailable"
        : /avail|sufficient|ready|funded/.test(rawStatus)
          ? "available"
          : null;

  return {
    balance: kobo(r.balance, ...pick(acct, "balance"), r.salaryBalance, r.salaryAccountBalance),
    accountNumber: str(...pick(acct, "accountNumber"), r.accountNumber),
    accountName: str(...pick(acct, "accountName"), r.accountName),
    allocation: {
      amount: allocated,
      activeRules: num(...pick(alloc, "activeRules", "rulesRunning", "count", "running"), r.activeRules),
      percentOfSalary: pct,
    },
    wallets: {
      total: kobo(...pick(wal, "total", "amount", "balance"), r.walletTotal, r.walletsTotal, r.totalInWallets),
      active: num(...pick(wal, "active", "activeWallets", "count"), r.activeWallets),
      withTarget: num(...pick(wal, "withTarget", "targetWallets", "targets"), r.targetWallets),
    },
    nextRun: {
      date: str(...pick(next, "date", "scheduledFor", "expectedAt", "nextRunAt"), typeof r.nextSplitRun === "string" ? r.nextSplitRun : null),
      fundStatus,
    },
    partition: { salary, wallets: toWallets, beneficiaries: toBens, remaining },
  };
}

export type Bucket = { label: string; start: string; wallets: number; beneficiaries: number; inflow: number };

/** Cash-flow buckets: accepts a bare array or `{ buckets | items | data }`. Amounts are kept positive. */
export function normaliseCashFlow(raw: unknown): Bucket[] {
  const r = obj(raw);
  const list = Array.isArray(raw) ? raw : Array.isArray(r?.buckets) ? r.buckets : Array.isArray(r?.items) ? r.items : Array.isArray(r?.data) ? r.data : [];
  return (list as unknown[])
    .map((b) => {
      const o = obj(b) ?? {};
      const start = str(o.period, o.month, o.date, o.start, o.from, o.label) ?? "";
      return {
        start,
        label: str(o.label) ?? start,
        wallets: Math.abs(kobo(o.wallets, o.toWallets, o.walletsAmount, o.wallet) ?? 0),
        beneficiaries: Math.abs(kobo(o.beneficiaries, o.toBeneficiaries, o.beneficiariesAmount, o.beneficiary) ?? 0),
        inflow: Math.abs(kobo(o.inflow, o.salary, o.credits, o.income, o.in) ?? 0),
      };
    })
    .filter((b) => b.start);
}

/** Percentage change, or null when there's nothing to compare against. */
export function percentChange(now: number, before: number | undefined): number | null {
  if (before === undefined || before === 0) return null;
  return ((now - before) / before) * 100;
}

/**
 * Axis maximum for three gridlines each side of zero: 3 × a "nice" step
 * (1, 2, 2.5 or 5 × 10ⁿ), so every tick label is a round number. In kobo.
 */
export function niceMax(max: number): number {
  if (max <= 0) return 7_500_000; // empty chart: ₦25k steps
  const raw = max / 3;
  const exp = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= raw) return 3 * m * exp;
  return 30 * exp;
}

/** "Nov 25, 2026" (the dashboard's date style), in Lagos time; the input if it isn't a date. */
export function shortDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { timeZone: "Africa/Lagos", month: "short", day: "numeric", year: "numeric" });
}

/** Compact naira for axis labels: ₦65k, ₦1.2m. */
export function compactNaira(koboValue: number): string {
  const n = koboValue / 100;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const fmt = (v: number, s: string) => `${sign}₦${Number.isInteger(v) ? v : v.toFixed(1).replace(/\.0$/, "")}${s}`;
  if (abs >= 1_000_000) return fmt(abs / 1_000_000, "m");
  if (abs >= 1_000) return fmt(abs / 1_000, "k");
  return fmt(abs, "");
}

/** "2026-06" / "2026-06-01" → "Jun 26"; daily buckets → "Dec 05". */
export function bucketLabel(start: string, daily: boolean): string {
  const d = new Date(start.length === 7 ? `${start}-01T12:00:00Z` : start.length === 10 ? `${start}T12:00:00Z` : start);
  if (Number.isNaN(d.getTime())) return start;
  const month = d.toLocaleString("en-US", { month: "short", timeZone: "Africa/Lagos" });
  return daily ? `${month} ${String(d.getUTCDate()).padStart(2, "0")}` : `${month} ${String(d.getUTCFullYear()).slice(2)}`;
}

/** Tooltip date: "December 05, 2025", or "June 2026" for a monthly bucket. */
export function bucketTitle(start: string, daily: boolean): string {
  const d = new Date(start.length === 7 ? `${start}-01T12:00:00Z` : start.length === 10 ? `${start}T12:00:00Z` : start);
  if (Number.isNaN(d.getTime())) return start;
  return d.toLocaleString("en-US", { timeZone: "Africa/Lagos", month: "long", year: "numeric", ...(daily ? { day: "2-digit" } : {}) });
}

/** Onboarding percent and step states for the "Complete your account setup" card. */
export function onboardingState(progress: unknown, kycApproved: boolean, setupDone: boolean) {
  const p = obj(obj(progress)?.progress);
  const percent = num(p?.percent, obj(progress)?.percent);
  return {
    percent: Math.max(0, Math.min(100, Math.round(percent ?? (kycApproved ? (setupDone ? 100 : 67) : 34)))),
    kycDone: kycApproved,
    setupDone,
  };
}
