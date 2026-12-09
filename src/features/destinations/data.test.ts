import { describe, expect, it } from "vitest";
import { findRule, normaliseBeneficiary, normaliseWallet } from "./data";

describe("normaliseWallet", () => {
  it("reads a flat wallet", () => {
    const w = normaliseWallet({ id: "w1", name: "Trip", balance: "100", targetAmount: 500, category: { name: "Vacation" }, rule: { id: "r1", method: "percentage", value: 20 } });
    expect(w).toMatchObject({ id: "w1", balance: 100, targetAmount: 500, categoryName: "Vacation", totalAllocated: 0 });
    expect(w?.ruleView?.id).toBe("r1");
  });
  it("reads an envelope with totals and rule beside the wallet", () => {
    const w = normaliseWallet({ wallet: { id: "w2", name: "X", availableBalance: 10.6 }, totalAllocated: 30, totalMovedBack: 5, rule: { id: "r2" } });
    expect(w).toMatchObject({ id: "w2", balance: 11, totalAllocated: 30, totalMovedBack: 5 });
    expect(w?.ruleView?.id).toBe("r2");
  });
  it("returns null for junk", () => {
    expect(normaliseWallet(null)).toBeNull();
    expect(normaliseWallet({ name: "no id" })).toBeNull();
  });
});

describe("normaliseBeneficiary", () => {
  it("fills safe defaults", () => {
    const b = normaliseBeneficiary({ id: "b1", accountNumber: 123, status: "weird", bank: { name: "Zenith" } });
    expect(b).toMatchObject({ id: "b1", accountNumber: "123", accountName: "Beneficiary", bankName: "Zenith", status: "active", totalAllocated: 0 });
  });
});

describe("findRule", () => {
  const rules = [
    { id: "r1", walletId: "w1" },
    { id: "r2", beneficiaryId: "b1" },
  ] as never[];
  it("matches by destination", () => {
    expect(findRule(rules, { walletId: "w1" })?.id).toBe("r1");
    expect(findRule(rules, { beneficiaryId: "b1" })?.id).toBe("r2");
    expect(findRule(rules, { walletId: "zz" })).toBeNull();
  });
});
