/**
 * Money helpers. All amounts are integer kobo (1 NGN = 100 kobo).
 * We never use floating point for money: user input is parsed as a string.
 */

export type Kobo = number;

const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const nairaFormatterFixed = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function assertKobo(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`Expected integer kobo, got ${value}`);
  }
}

/** ₦850,000 — drops ".00" when there are no kobo, keeps it otherwise. */
export function formatNaira(kobo: Kobo, opts: { fixed?: boolean } = {}): string {
  assertKobo(kobo);
  // Division here is display-only; the result is never fed back into maths.
  const value = kobo / 100;
  const hasKobo = kobo % 100 !== 0;
  return (opts.fixed || hasKobo ? nairaFormatterFixed : nairaFormatter).format(value);
}

/** Signed display, e.g. "+₦850,000" / "−₦50,000". */
export function formatSignedNaira(kobo: Kobo): string {
  if (kobo === 0) return formatNaira(0);
  const sign = kobo > 0 ? "+" : "−";
  return `${sign}${formatNaira(Math.abs(kobo))}`;
}

/**
 * Parse what a user typed ("850,000", "₦1,250.5", "  12 ") into kobo.
 * Returns null for anything that isn't a valid non-negative amount with ≤2 decimals.
 */
export function parseNairaInput(raw: string): Kobo | null {
  const cleaned = raw.replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const kobo = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(kobo) ? kobo : null;
}

/** Kobo → plain editable string ("850000" or "1250.50") for form inputs. */
export function koboToInput(kobo: Kobo): string {
  assertKobo(kobo);
  const whole = Math.trunc(kobo / 100);
  const frac = kobo % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

/**
 * Percentages carry up to 2 decimals. We hold them as basis points
 * (12.5% → 1250) so maths stays in integers.
 */
export function parsePercentInput(raw: string): number | null {
  const cleaned = raw.replace(/[%\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return bps <= 10_000 ? bps : null;
}

/** Percent of a base amount, rounded DOWN so it can never exceed the base. */
export function percentOf(baseKobo: Kobo, bps: number): Kobo {
  assertKobo(baseKobo);
  return Math.floor((baseKobo * bps) / 10_000);
}

export function maskAccountNumber(acct: string | null | undefined): string {
  if (!acct) return "—";
  return acct.length <= 4 ? acct : `••••••${acct.slice(-4)}`;
}
