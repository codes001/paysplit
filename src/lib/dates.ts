/** Dates are shown in Lagos time (the API filters by Lagos-time YYYY-MM-DD). */
export const TZ = "Africa/Lagos";

const dateFmt = new Intl.DateTimeFormat("en-NG", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-NG", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
const longFmt = new Intl.DateTimeFormat("en-NG", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const formatDate = (iso: string | Date) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string | Date) => `${dateFmt.format(new Date(iso))} | ${timeFmt.format(new Date(iso))}`;
export const formatLongDate = (iso: string | Date) => longFmt.format(new Date(iso));

/** YYYY-MM-DD in Lagos time, for API date filters. */
export function toLagosISODate(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts; // en-CA gives YYYY-MM-DD
}

export function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

/**
 * Next expected payday from a day-of-month (1–31). If the month is shorter,
 * use its last day (PRD FR-08). Computed in Lagos time.
 */
export function nextPayday(paydayDay: number, from = new Date()): Date {
  const [y, m, d] = toLagosISODate(from).split("-").map(Number);
  const clamp = (year: number, month0: number) => Math.min(paydayDay, new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate());
  let year = y;
  let month0 = m - 1;
  if (d > clamp(year, month0)) {
    month0 += 1;
    if (month0 > 11) {
      month0 = 0;
      year += 1;
    }
  }
  return new Date(Date.UTC(year, month0, clamp(year, month0), 12));
}

export const greeting = (d = new Date()) => {
  const h = Number(new Intl.DateTimeFormat("en-NG", { timeZone: TZ, hour: "numeric", hour12: false }).format(d));
  return h < 12 ? "Good Morning" : h < 17 ? "Good Afternoon" : "Good Evening";
};
