import { describe, expect, it } from "vitest";
import {
  destinationLabel,
  normaliseRuleSummary,
  normaliseRun,
  ruleAmount,
  segments,
} from "./data";

const BASE = 85_000_000; // ₦850,000

describe("normaliseRuleSummary", () => {
  it("reads the documented fields", () => {
    expect(
      normaliseRuleSummary({
        monthlyBaseline: BASE,
        totalAllocated: 61_250_000,
        remainder: 23_750_000,
      }),
    ).toEqual({ baseline: BASE, allocated: 61_250_000, remainder: 23_750_000 });
  });
  it("derives the remainder and survives junk", () => {
    expect(
      normaliseRuleSummary({ monthlyBaseline: "100", totalAllocated: 30 }),
    ).toEqual({ baseline: 100, allocated: 30, remainder: 70 });
    expect(normaliseRuleSummary(null)).toEqual({
      baseline: 0,
      allocated: 0,
      remainder: 0,
    });
  });
});

describe("ruleAmount", () => {
  it("uses the API's allocatedThisMonth when present", () =>
    expect(
      ruleAmount(
        { method: "percentage", value: 15, allocatedThisMonth: 3_750_000 },
        BASE,
      ),
    ).toBe(3_750_000));
  it("computes percentage rules from the baseline, rounding down", () => {
    expect(ruleAmount({ method: "percentage", value: 15 }, BASE)).toBe(
      12_750_000,
    );
    expect(ruleAmount({ method: "percentage", value: 12.5 }, 333)).toBe(41);
  });
  it("uses fixed values as kobo", () =>
    expect(ruleAmount({ method: "fixed", value: 5_000_000 }, BASE)).toBe(
      5_000_000,
    ));
});

describe("segments", () => {
  const rules = [
    {
      id: "b",
      name: "B",
      priority: 2,
      method: "fixed" as const,
      value: 8_500_000,
      status: "active" as const,
    },
    {
      id: "a",
      name: "A",
      priority: 1,
      method: "percentage" as const,
      value: 20,
      status: "active" as const,
    },
    {
      id: "p",
      name: "Paused",
      priority: 0,
      method: "fixed" as const,
      value: 100,
      status: "paused" as const,
    },
  ];
  it("orders active rules by priority, with shares of the baseline", () => {
    const s = segments(rules, BASE);
    expect(s.map((x) => x.id)).toEqual(["a", "b"]);
    expect(s[0].percent).toBeCloseTo(20);
    expect(s[1].percent).toBeCloseTo(10);
    expect(s[0].fill).not.toBe(s[1].fill);
  });
  it("is empty without a baseline", () =>
    expect(segments(rules, 0)).toEqual([]));
});

describe("destinationLabel", () => {
  const wallets = [{ id: "w1", name: "Emergency Fund" }];
  const bens = [
    { id: "b1", accountName: "Mrs. Funke Adebayo", bankName: "GTBank" },
  ];
  it("formats wallets and beneficiaries like the design", () => {
    expect(
      destinationLabel(
        { destinationType: "wallet", walletId: "w1" },
        wallets,
        bens,
      ),
    ).toBe("Emergency Fund (wallet)");
    expect(
      destinationLabel(
        { destinationType: "beneficiary", beneficiaryId: "b1" },
        wallets,
        bens,
      ),
    ).toBe("Mrs. Funke Adebayo (GTBank)");
  });
  it("prefers names in the rule itself", () => {
    expect(
      destinationLabel(
        { destinationType: "wallet", destinationName: "Tax Reserve" },
        [],
        [],
      ),
    ).toBe("Tax Reserve (wallet)");
    expect(
      destinationLabel(
        {
          destinationType: "beneficiary",
          destination: { accountName: "IKEDC", bankName: "Zenith" },
        },
        [],
        [],
      ),
    ).toBe("IKEDC (Zenith)");
  });
});

describe("normaliseRun", () => {
  it("reads totals and skipped reasons", () => {
    const r = normaliseRun({
      status: "partially_completed",
      totalAllocated: 100,
      remainder: 5,
      transactions: [{}, {}],
      skipped: [{ ruleName: "Rent", reason: "Insufficient balance" }],
    });
    expect(r).toEqual({
      status: "partially_completed",
      allocated: 100,
      remainder: 5,
      transfers: 2,
      skipped: [{ name: "Rent", reason: "Insufficient balance" }],
    });
  });
  it("accepts an envelope and junk", () => {
    expect(normaliseRun({ run: { status: "completed" } }).status).toBe(
      "completed",
    );
    expect(normaliseRun(undefined)).toEqual({
      status: "completed",
      allocated: null,
      remainder: null,
      transfers: 0,
      skipped: [],
    });
  });
});
