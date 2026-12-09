import { describe, expect, it } from "vitest";
import { shortDate, bucketLabel, compactNaira, niceMax, normaliseCashFlow, normaliseSummary, onboardingState, percentChange } from "./dashboard-data";

describe("normaliseSummary", () => {
  it("reads nested objects", () => {
    const s = normaliseSummary({
      salaryAccount: { balance: 85_000_000, accountNumber: "1029384756", accountName: "Paul Clarke" },
      splitAllocation: { amount: 61_250_000, activeRules: 6, percentOfSalary: 72 },
      wallets: { total: 161_000_000, active: 5, withTarget: 4 },
      nextSplitRun: { date: "2026-11-25", fundStatus: "unavailable" },
      partition: { salary: 85_000_000, wallets: 47_750_000, beneficiaries: 13_500_000, remaining: 23_750_000 },
    });
    expect(s.balance).toBe(85_000_000);
    expect(s.accountNumber).toBe("1029384756");
    expect(s.allocation).toEqual({ amount: 61_250_000, activeRules: 6, percentOfSalary: 72 });
    expect(s.wallets).toEqual({ total: 161_000_000, active: 5, withTarget: 4 });
    expect(s.nextRun).toEqual({ date: "2026-11-25", fundStatus: "unavailable" });
    expect(s.partition.remaining).toBe(23_750_000);
  });

  it("reads flat fields and derives percent and remainder", () => {
    const s = normaliseSummary({ balance: "100", totalAllocated: 50, walletTotal: 10.4, monthlyBaseline: 200, nextSplitRun: "2026-12-28" });
    expect(s.balance).toBe(100);
    expect(s.wallets.total).toBe(10);
    expect(s.allocation.percentOfSalary).toBe(25);
    expect(s.partition.remaining).toBe(150);
    expect(s.nextRun.date).toBe("2026-12-28");
  });

  it("never throws on junk and returns nulls", () => {
    for (const junk of [null, undefined, "x", 3, [], { balance: "abc", wallets: [] }]) {
      const s = normaliseSummary(junk);
      expect(s.balance).toBeNull();
      expect(s.nextRun.fundStatus).toBeNull();
    }
  });

  it("maps fund status words and booleans", () => {
    expect(normaliseSummary({ nextSplitRun: { status: "insufficient_funds" } }).nextRun.fundStatus).toBe("unavailable");
    expect(normaliseSummary({ nextSplitRun: { status: "available" } }).nextRun.fundStatus).toBe("available");
    expect(normaliseSummary({ nextSplitRun: { sufficientFunds: false } }).nextRun.fundStatus).toBe("unavailable");
  });
});

describe("normaliseCashFlow", () => {
  it("accepts an array or an envelope, and keeps amounts positive", () => {
    const a = normaliseCashFlow([{ period: "2026-06", wallets: 100, beneficiaries: -40, inflow: 200 }]);
    expect(a).toEqual([{ start: "2026-06", label: "2026-06", wallets: 100, beneficiaries: 40, inflow: 200 }]);
    expect(normaliseCashFlow({ buckets: [{ month: "2026-07", toWallets: 5 }] })[0]).toMatchObject({ start: "2026-07", wallets: 5 });
    expect(normaliseCashFlow(null)).toEqual([]);
    expect(normaliseCashFlow([{ wallets: 1 }])).toEqual([]);
  });
});

describe("chart helpers", () => {
  it("picks nice axis maxima", () => {
    expect(niceMax(6_100_000)).toBe(7_500_000);
    expect(niceMax(2_300_000)).toBe(3_000_000);
    expect(niceMax(52_525_000)).toBe(60_000_000);
    expect(niceMax(0)).toBe(7_500_000);
  });
  it("formats compact naira", () => {
    expect(compactNaira(6_500_000)).toBe("₦65k");
    expect(compactNaira(-4_500_000)).toBe("-₦45k");
    expect(compactNaira(125_000_000)).toBe("₦1.3m");
    expect(compactNaira(0)).toBe("₦0");
  });
  it("labels buckets", () => {
    expect(bucketLabel("2025-06", false)).toBe("Jun 25");
    expect(bucketLabel("2025-12-05", true)).toBe("Dec 05");
  });
  it("formats short dates", () => {
    expect(shortDate("2026-11-25")).toBe("Nov 25, 2026");
    expect(shortDate("2025-11-21T10:00:00Z")).toBe("Nov 21, 2025");
    expect(shortDate("soon")).toBe("soon");
  });
  it("computes change", () => {
    expect(percentChange(118, 100)).toBeCloseTo(18);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(5, undefined)).toBeNull();
  });
});

describe("onboardingState", () => {
  it("uses the API percent when given, clamped", () => {
    expect(onboardingState({ progress: { percent: 34 } }, false, false).percent).toBe(34);
    expect(onboardingState({ progress: { percent: 140 } }, true, true).percent).toBe(100);
  });
  it("falls back to the steps done", () => {
    expect(onboardingState(null, false, false).percent).toBe(34);
    expect(onboardingState(null, true, false).percent).toBe(67);
  });
});
