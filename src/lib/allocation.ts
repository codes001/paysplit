import { percentOf, type Kobo } from "./money";

/**
 * Client-side preview of how PaySplit will execute rules (PRD FR-15, FR-19).
 * The backend is authoritative; this only powers previews and form validation.
 *
 * - Rules run in ascending priority; ties go to the earlier-created rule.
 * - Percentage rules use the ORIGINAL salary as their base.
 * - A rule that can't be fully funded is skipped (never partially paid).
 * - Whatever is left stays in the salary account.
 */

export type PreviewRule = {
  id: string;
  name: string;
  priority: number;
  createdAt: string;
  method: "fixed" | "percentage";
  /** kobo for fixed, basis points (12.5% → 1250) for percentage */
  amount: number;
};

export type PreviewLine = {
  rule: PreviewRule;
  requested: Kobo;
  allocated: Kobo;
  status: "allocated" | "skipped";
  availableBefore: Kobo;
};

export type Preview = {
  lines: PreviewLine[];
  totalAllocated: Kobo;
  remainder: Kobo;
};

export function sortRules<T extends Pick<PreviewRule, "priority" | "createdAt">>(rules: T[]): T[] {
  return [...rules].sort(
    (a, b) => a.priority - b.priority || Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
}

export function requestedAmount(rule: PreviewRule, salary: Kobo): Kobo {
  return rule.method === "fixed" ? rule.amount : percentOf(salary, rule.amount);
}

export function previewSplit(salary: Kobo, rules: PreviewRule[]): Preview {
  let available = salary;
  const lines: PreviewLine[] = [];

  for (const rule of sortRules(rules)) {
    const requested = requestedAmount(rule, salary);
    const fits = requested <= available;
    lines.push({
      rule,
      requested,
      allocated: fits ? requested : 0,
      status: fits ? "allocated" : "skipped",
      availableBefore: available,
    });
    if (fits) available -= requested;
  }

  return { lines, totalAllocated: salary - available, remainder: available };
}

/**
 * Form validation for the rule builder: does adding/editing `candidate`
 * push the planned total over the monthly baseline?
 */
export function overAllocationBy(
  baseline: Kobo,
  otherRules: PreviewRule[],
  candidate: PreviewRule,
): Kobo {
  const total = [...otherRules, candidate].reduce(
    (sum, r) => sum + requestedAmount(r, baseline),
    0,
  );
  return Math.max(0, total - baseline);
}
