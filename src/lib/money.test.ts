import { describe, expect, it } from "vitest";
import {
  formatNaira,
  formatSignedNaira,
  koboToInput,
  maskAccountNumber,
  parseNairaInput,
  parsePercentInput,
  percentOf,
} from "./money";
import { overAllocationBy, previewSplit, type PreviewRule } from "./allocation";

describe("parseNairaInput", () => {
  it.each([
    ["850000", 85_000_000],
    ["850,000", 85_000_000],
    ["₦1,250.5", 125_050],
    ["0.01", 1],
    ["  12 ", 1_200],
  ])("parses %s", (input, kobo) => expect(parseNairaInput(input)).toBe(kobo));

  it.each(["", "abc", "1.234", "-5", "1e5", "12.3.4"])("rejects %s", (input) =>
    expect(parseNairaInput(input)).toBeNull(),
  );

  it("avoids float drift (0.1 + 0.2 style)", () => {
    expect(parseNairaInput("0.29")).toBe(29);
    expect(parseNairaInput("1.15")).toBe(115);
  });
});

describe("formatting", () => {
  it("formats whole naira without decimals", () => {
    expect(formatNaira(85_000_000)).toMatch(/₦850,000$/);
  });
  it("keeps kobo when present", () => {
    expect(formatNaira(125_050)).toMatch(/₦1,250\.50$/);
  });
  it("signs amounts", () => {
    expect(formatSignedNaira(-5_000_000)).toMatch(/^−₦50,000$/);
    expect(formatSignedNaira(100)).toMatch(/^\+₦1$/);
  });
  it("round-trips to input", () => {
    expect(koboToInput(125_050)).toBe("1250.50");
    expect(koboToInput(85_000_000)).toBe("850000");
  });
  it("rejects non-integer kobo", () => {
    expect(() => formatNaira(1.5)).toThrow();
  });
  it("masks account numbers", () => {
    expect(maskAccountNumber("1029384756")).toBe("••••••4756");
  });
});

describe("percentages", () => {
  it("parses into basis points", () => {
    expect(parsePercentInput("12.5")).toBe(1250);
    expect(parsePercentInput("100")).toBe(10_000);
    expect(parsePercentInput("100.01")).toBeNull();
    expect(parsePercentInput("1.234")).toBeNull();
  });
  it("rounds down so it never exceeds the base", () => {
    expect(percentOf(999, 3333)).toBe(332);
    expect(percentOf(100, 10_000)).toBe(100);
  });
});

const rule = (p: Partial<PreviewRule> & Pick<PreviewRule, "id">): PreviewRule => ({
  name: p.id,
  priority: 1,
  createdAt: "2026-01-01T00:00:00Z",
  method: "fixed",
  amount: 0,
  ...p,
});

describe("previewSplit (PRD example: 600,000 salary)", () => {
  const salary = 60_000_000;
  const rules = [
    rule({ id: "tithe", priority: 1, method: "percentage", amount: 1000 }),
    rule({ id: "mum", priority: 2, amount: 10_000_000 }),
    rule({ id: "bro", priority: 3, amount: 5_000_000 }),
    rule({ id: "save", priority: 4, amount: 20_000_000 }),
  ];

  it("allocates in priority order and leaves the remainder", () => {
    const r = previewSplit(salary, rules);
    expect(r.lines.map((l) => l.allocated)).toEqual([
      6_000_000, 10_000_000, 5_000_000, 20_000_000,
    ]);
    expect(r.totalAllocated).toBe(41_000_000);
    expect(r.remainder).toBe(19_000_000);
  });

  it("skips a rule it cannot fully fund, then keeps going", () => {
    const r = previewSplit(15_000_000, rules);
    expect(r.lines.map((l) => l.status)).toEqual(["allocated", "allocated", "skipped", "skipped"]);
    // tithe = 10% of ORIGINAL 150k = 15k; mum 100k; bro 50k > 35k left → skipped
    expect(r.remainder).toBe(15_000_000 - 1_500_000 - 10_000_000);
  });

  it("uses created date to break priority ties", () => {
    const tied = [
      rule({ id: "later", priority: 1, createdAt: "2026-02-01T00:00:00Z", amount: 1 }),
      rule({ id: "earlier", priority: 1, createdAt: "2026-01-01T00:00:00Z", amount: 1 }),
    ];
    expect(previewSplit(10, tied).lines.map((l) => l.rule.id)).toEqual(["earlier", "later"]);
  });

  it("flags over-allocation in the builder", () => {
    const over = overAllocationBy(salary, rules, rule({ id: "x", amount: 20_000_000 }));
    expect(over).toBe(1_000_000);
    expect(overAllocationBy(salary, rules, rule({ id: "y", amount: 1 }))).toBe(0);
  });
});
