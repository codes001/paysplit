/**
 * Pure helpers for the setup checklist modal (Figma setup-1…4).
 * Kept free of React so they can be unit-tested.
 */

export const SETUP_STEPS = [
  { key: "income", title: "Income", subtitle: "Salary Info" },
  { key: "wallet", title: "Wallets", subtitle: "Savings Pocket" },
  { key: "beneficiary", title: "Recipients", subtitle: "Beneficiary" },
  { key: "rule", title: "Rules", subtitle: "Split Strategy" },
] as const;

export type SetupStepKey = (typeof SETUP_STEPS)[number]["key"];
export type SetupDone = Record<SetupStepKey, boolean>;

const MATCHERS: [SetupStepKey, RegExp][] = [
  ["income", /income|salary/i],
  ["wallet", /wallet/i],
  ["beneficiary", /beneficiar|recipient/i],
  ["rule", /rule|split/i],
];

const isDone = (v: unknown): boolean => {
  if (typeof v === "boolean") return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.done === "boolean") return o.done;
    if (typeof o.completed === "boolean") return o.completed;
    if (typeof o.complete === "boolean") return o.complete;
    if (typeof o.status === "string") return /^(done|complete|completed)$/i.test(o.status);
  }
  if (typeof v === "string") return /^(done|complete|completed)$/i.test(v);
  return false;
};

/**
 * The API documents `setupChecklist` only as "drives the 4-step modal", so
 * accept either a list of `{ key, done }` items or a `{ income: true, … }` map.
 */
export function parseChecklist(progress: unknown): SetupDone {
  const done: SetupDone = { income: false, wallet: false, beneficiary: false, rule: false };
  const raw = (progress as { setupChecklist?: unknown } | null)?.setupChecklist;
  const entries: [string, unknown][] = Array.isArray(raw)
    ? raw.map((item) => {
        const o = (item ?? {}) as Record<string, unknown>;
        return [String(o.key ?? o.id ?? o.step ?? o.name ?? o.label ?? ""), item];
      })
    : raw && typeof raw === "object"
      ? Object.entries(raw as Record<string, unknown>)
      : [];
  for (const [name, value] of entries) {
    const match = MATCHERS.find(([, re]) => re.test(name));
    if (match && isDone(value)) done[match[0]] = true;
  }
  return done;
}

/** Index of the first step still to do (resume point); the last step if all are done. */
export function firstOpenStep(done: SetupDone): number {
  const i = SETUP_STEPS.findIndex((s) => !done[s.key]);
  return i === -1 ? SETUP_STEPS.length - 1 : i;
}

/** 1 → "1st", 22 → "22nd", 28 → "28th" (payday dropdown). */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/**
 * Live formatting for naira inputs: keeps digits and one decimal point
 * (max 2 places) and groups thousands — "850000" → "₦850,000".
 * Returns "" when nothing numeric was typed, so the placeholder shows.
 */
export function formatNairaTyping(raw: string): string {
  let cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot !== -1) cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  if (!cleaned) return "";
  const [whole, frac] = cleaned.split(".");
  const grouped = (whole.replace(/^0+(?=\d)/, "") || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `₦${grouped}${frac !== undefined ? `.${frac}` : ""}`;
}

/** Account numbers are 10-digit NUBANs. */
export const NUBAN = /^\d{10}$/;

/** Basis points (1250) → the API's percent value (12.5). */
export const bpsToPercent = (bps: number) => bps / 100;

/** Wallet accent colours (API enum) with the swatch shown in the dropdown. */
export const ACCENT_SWATCH: Record<string, string> = {
  green: "#14ae1c",
  orange: "#ff9538",
  purple: "#8e51ff",
  blue: "#33a7f5",
  red: "#ff383c",
  yellow: "#f5c400",
  teal: "#14b8a6",
  pink: "#ec4899",
};
export const ACCENT_COLORS = Object.keys(ACCENT_SWATCH);

/** Pull an `id` out of a create response that may be `{ id }`, `{ wallet: { id } }`, etc. */
export function idFrom(body: unknown, ...keys: string[]): string | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  if (typeof o.id === "string") return o.id;
  for (const k of keys) {
    const inner = o[k] as Record<string, unknown> | undefined;
    if (inner && typeof inner.id === "string") return inner.id;
  }
  return null;
}
