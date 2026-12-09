import { describe, expect, it } from "vitest";
import { firstOpenStep, formatNairaTyping, idFrom, ordinal, parseChecklist } from "./setup-state";

describe("parseChecklist", () => {
  it("reads a list of { key, done } items", () => {
    const done = parseChecklist({
      setupChecklist: [
        { key: "income", done: true },
        { key: "wallet", done: true },
        { key: "beneficiary", done: false },
        { key: "splitRule", done: false },
      ],
    });
    expect(done).toEqual({ income: true, wallet: true, beneficiary: false, rule: false });
  });

  it("reads a map, including nested status objects", () => {
    expect(parseChecklist({ setupChecklist: { salaryIncome: true, wallets: { status: "completed" }, recipients: false } })).toEqual({
      income: true,
      wallet: true,
      beneficiary: false,
      rule: false,
    });
  });

  it("treats a missing or unknown shape as nothing done", () => {
    expect(parseChecklist(null)).toEqual({ income: false, wallet: false, beneficiary: false, rule: false });
    expect(parseChecklist({ setupChecklist: "?" })).toEqual({ income: false, wallet: false, beneficiary: false, rule: false });
  });
});

describe("firstOpenStep", () => {
  it("resumes at the first unfinished step", () => {
    expect(firstOpenStep({ income: true, wallet: false, beneficiary: false, rule: false })).toBe(1);
    expect(firstOpenStep({ income: true, wallet: true, beneficiary: true, rule: false })).toBe(3);
    expect(firstOpenStep({ income: true, wallet: true, beneficiary: true, rule: true })).toBe(3);
  });
});

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [28, "28th"],
    [31, "31st"],
  ])("%i → %s", (n, s) => expect(ordinal(n)).toBe(s));
});

describe("formatNairaTyping", () => {
  it("groups thousands and adds the naira sign", () => {
    expect(formatNairaTyping("850000")).toBe("₦850,000");
    expect(formatNairaTyping("₦1,500,000")).toBe("₦1,500,000");
  });
  it("keeps at most two decimals and one point", () => {
    expect(formatNairaTyping("1250.505")).toBe("₦1,250.50");
    expect(formatNairaTyping("12.3.4")).toBe("₦12.34");
  });
  it("drops leading zeros and junk, and empties when nothing numeric is left", () => {
    expect(formatNairaTyping("00850")).toBe("₦850");
    expect(formatNairaTyping("₦")).toBe("");
    expect(formatNairaTyping("abc")).toBe("");
  });
});

describe("idFrom", () => {
  it("finds the id at the top level or under a named key", () => {
    expect(idFrom({ id: "a" })).toBe("a");
    expect(idFrom({ wallet: { id: "b" } }, "wallet")).toBe("b");
    expect(idFrom({ rule: {} }, "rule")).toBeNull();
    expect(idFrom(null)).toBeNull();
  });
});
