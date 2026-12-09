import { describe, expect, it } from "vitest";
import {
  amountLabel,
  createdDate,
  dayMonth,
  goalPercent,
  longDateTime,
  maskAccount,
  modifiedDate,
  pageList,
  rowsToCsv,
  ruleValue,
  tableDateTime,
  txnCategory,
  txnKind,
  txnName,
} from "./format";

describe("transaction display", () => {
  it("classifies kinds from type, falling back to the sign", () => {
    expect(txnKind({ type: "wallet" })).toBe("wallet");
    expect(txnKind({ type: "beneficiary" })).toBe("beneficiary");
    expect(txnKind({ type: "salary" })).toBe("salary");
    expect(txnKind({ type: "x", signedAmount: 100 })).toBe("salary");
    expect(txnKind({ signedAmount: -100 })).toBe("wallet");
  });
  it("labels amounts: minus for out, no sign for in", () => {
    expect(amountLabel({ signedAmount: -85_000_000 })).toBe("-₦850,000");
    expect(amountLabel({ signedAmount: 85_000_000 })).toBe("₦850,000");
    expect(amountLabel({ amount: 150 })).toBe("₦1.50");
    expect(amountLabel({})).toBe("₦0");
  });
  it("picks a name and category", () => {
    expect(txnName({ destination: "Dec Trip Fund Wallet" })).toBe("Dec Trip Fund Wallet");
    expect(txnName({ reference: "PAY-1" })).toBe("PAY-1");
    expect(txnName({})).toBe("Transaction");
    expect(txnCategory({ category: { id: "1", name: "Savings", slug: "s" } })).toBe("Savings");
    expect(txnCategory({ type: "salary" })).toBe("Salary");
    expect(txnCategory({ type: "wallet" })).toBeNull();
  });
});

describe("dates", () => {
  const iso = "2025-11-21T11:00:00Z"; // 12:00 PM in Lagos
  it("formats like the design", () => {
    expect(tableDateTime(iso)).toBe("Nov 21, 2025 | 12:00PM");
    expect(longDateTime("2026-10-25T08:00:00Z")).toBe("Oct 25, 2026 at 09:00 AM");
    expect(modifiedDate(iso)).toBe("Nov, 21 2025");
    expect(createdDate("2026-12-23T10:00:00Z")).toBe("Dec 23 2026");
    expect(dayMonth(new Date("2026-11-25T12:00:00Z"))).toBe("Nov 25th");
    expect(dayMonth(new Date("2026-11-22T12:00:00Z"))).toBe("Nov 22nd");
  });
  it("shows a dash for bad dates", () => {
    expect(tableDateTime("nope")).toBe("—");
    expect(modifiedDate(null)).toBe("—");
  });
});

describe("pageList", () => {
  it("matches the design for page 1 of 10", () => expect(pageList(1, 10)).toEqual([1, 2, 3, 4, 5, "…", 10]));
  it("keeps the current page visible", () => {
    expect(pageList(6, 10)).toEqual([1, "…", 5, 6, 7, "…", 10]);
    expect(pageList(9, 10)).toEqual([1, "…", 6, 7, 8, 9, 10]);
    expect(pageList(2, 3)).toEqual([1, 2, 3]);
  });
});

describe("misc", () => {
  it("masks account numbers", () => expect(maskAccount("0123454857")).toBe("*****4857"));
  it("shows rule values", () => {
    expect(ruleValue({ method: "percentage", value: 20 })).toBe("20%");
    expect(ruleValue({ method: "percentage", value: 12.5 })).toBe("12.5%");
    expect(ruleValue({ method: "fixed", value: 3_000_000 })).toBe("₦30,000");
    expect(ruleValue(null)).toBe("—");
  });
  it("computes goal progress", () => {
    expect(goalPercent(45_000_000, 150_000_000)).toBe(30);
    expect(goalPercent(200, 100)).toBe(100);
    expect(goalPercent(1, null)).toBeNull();
    expect(goalPercent(0, 100, 75)).toBe(75);
  });
  it("builds CSV with escaping", () => {
    const csv = rowsToCsv([{ reference: "R1", destination: 'A, "B"', signedAmount: -150, status: "success", createdAt: "2026-01-01" }]);
    expect(csv.split("\n")[1]).toBe('R1,"A, ""B""",,2026-01-01,success,-1.50');
  });
});
