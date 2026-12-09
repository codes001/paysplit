"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import * as api from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { toLagosISODate } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import { qk } from "@/lib/queries";
import { bucketLabel, bucketTitle, compactNaira, niceMax, normaliseCashFlow, percentChange, type Bucket } from "./dashboard-data";

type Range = { id: string; label: string; from?: string; to?: string; daily: boolean };

function ranges(now = new Date()): Range[] {
  const today = toLagosISODate(now);
  const [y, m] = today.split("-").map(Number);
  const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
  const daysAgo = (n: number) => toLagosISODate(new Date(now.getTime() - n * 86_400_000));
  const short = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
  const nineMonthsAgo = (() => {
    const d = new Date(Date.UTC(y, m - 1 - 8, 1, 12));
    return toLagosISODate(d);
  })();
  return [
    { id: "9m", label: `${short(nineMonthsAgo)} - ${short(today)}`, daily: false },
    { id: "month", label: `${short(monthStart)} - ${short(today)}`, from: monthStart, to: today, daily: true },
    { id: "30d", label: `${short(daysAgo(29))} - ${short(today)}`, from: daysAgo(29), to: today, daily: true },
  ];
}
const RANGE_NAMES: Record<string, string> = { "9m": "Last 9 months", month: "This month", "30d": "Last 30 days" };

export function CashFlow() {
  const options = useMemo(() => ranges(), []);
  const [rangeId, setRangeId] = useState("9m");
  const range = options.find((r) => r.id === rangeId) ?? options[0];
  const q = { from: range.from, to: range.to };
  const flow = useQuery({
    queryKey: qk.cashFlow(q),
    queryFn: () => api.dashboard.cashFlow(q),
    select: normaliseCashFlow,
  });
  // Daily buckets for short ranges, as the API documents (≤ 62 days).
  const buckets = flow.data ?? [];
  const daily = range.daily || (buckets[0]?.start.length ?? 0) > 7;

  const last = buckets.at(-1);
  const prev = buckets.at(-2);
  const headline = last ? last.inflow || last.wallets + last.beneficiaries : 0;
  const prevHeadline = prev ? prev.inflow || prev.wallets + prev.beneficiaries : undefined;
  const change = percentChange(headline, prevHeadline);

  return (
    <section aria-labelledby="cashflow-title" className="px-2 pt-2 sm:px-5 sm:pt-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="cashflow-title" className="text-lg text-ink">
            Salary Allocation &amp; Split Cash Flow
          </h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="text-[32px] leading-10 font-semibold text-[#171918] sm:text-[36px]">{headline ? formatNaira(headline) : "₦0.0"}</span>
            <span className="text-sm text-[#0f9523]">{change === null ? "+0%" : `${change >= 0 ? "+" : ""}${Math.round(change)}%`}</span>
            <span className="text-sm text-[#5f5f5f]">from last {daily ? "period" : "month"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:pt-6">
          <ul className="flex items-center gap-5 text-base text-ink" aria-label="Legend">
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2 rounded-full bg-brand-500" /> Wallets
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2 rounded-full bg-black" /> Beneficiaries
            </li>
          </ul>
          <label className="relative">
            <span className="sr-only">Date range</span>
            <select
              value={rangeId}
              onChange={(e) => setRangeId(e.target.value)}
              className="h-12 appearance-none rounded-[12px] border border-[#e4e4e4] bg-white pr-11 pl-5 text-base text-ink transition-colors focus:border-brand-600 focus:outline-none focus:shadow-[var(--focus-line)]"
            >
              {options.map((o) => (
                <option key={o.id} value={o.id} aria-label={RANGE_NAMES[o.id]}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2" />
          </label>
        </div>
      </div>

      <div className="mt-6">
        {flow.isPending ? (
          <Skeleton className="h-[340px] w-full" />
        ) : flow.isError ? (
          <ErrorState error={flow.error} onRetry={() => flow.refetch()} />
        ) : (
          <Chart buckets={buckets} daily={daily} />
        )}
      </div>
    </section>
  );
}

const PLOT_H = 300;

function Chart({ buckets, daily }: { buckets: Bucket[]; daily: boolean }) {
  const columns = buckets.length ? buckets : placeholderBuckets();
  const empty = !buckets.some((b) => b.wallets || b.beneficiaries);
  const max = niceMax(Math.max(0, ...columns.flatMap((b) => [b.wallets, b.beneficiaries])));
  // Default highlight: the latest bucket with any money moved.
  const latest = [...columns].reverse().findIndex((b) => b.wallets || b.beneficiaries);
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? (latest === -1 ? null : columns.length - 1 - latest);
  const ticks = [1, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -1].map((f) => Math.round(f * max));
  const half = PLOT_H / 2;

  const onKey = (e: KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null || next < 0 || next >= columns.length) return;
    e.preventDefault();
    setActive(next);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className="relative overflow-x-auto pb-1">
      <div className="relative min-w-[520px] pl-14">
        {/* Y axis */}
        <div aria-hidden className="absolute top-0 left-0 flex w-12 flex-col justify-between pr-1 text-right text-[13px] whitespace-nowrap text-[#5f5f5f]" style={{ height: PLOT_H }}>
          {ticks.map((t, i) => (
            <span key={i} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {compactNaira(t)}
            </span>
          ))}
        </div>
        <div className="relative border-b border-l border-[#e9e9e9]" style={{ height: PLOT_H }}>
          {ticks.map((t, i) => (
            <span
              key={i}
              aria-hidden
              className={cn("absolute inset-x-0", t === 0 ? "border-t border-dashed border-[#5f5f5f]" : "border-t border-[#f2f2f2]")}
              style={{ top: (i / (ticks.length - 1)) * PLOT_H }}
            />
          ))}
          <div className="absolute inset-0 flex" role="group" aria-label="Cash flow by period. Use left and right arrow keys to move between periods.">
            {columns.map((b, i) => {
              const up = Math.round((b.wallets / max) * half);
              const down = Math.round((b.beneficiaries / max) * half);
              const on = i === shown && !empty;
              const label = `${bucketTitle(b.start, daily)}: ${formatNaira(b.wallets)} to wallets, ${formatNaira(b.beneficiaries)} to beneficiaries`;
              return (
                <button
                  key={b.start + i}
                  type="button"
                  tabIndex={i === (shown ?? columns.length - 1) ? 0 : -1}
                  aria-label={label}
                  aria-pressed={on}
                  disabled={empty}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className="group relative h-full flex-1 border-r border-dashed border-[#e9e9e9] last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-700"
                >
                  {on && <span aria-hidden className="absolute inset-y-0 right-0 border-r-2 border-dashed border-[#414141]" />}
                  {up > 0 && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-[10%] border-t-2 border-brand-500 transition-colors",
                        on ? "rounded-t-[16px] bg-brand-500" : "bg-gradient-to-b from-[#ebf6fe] to-white/0",
                      )}
                      style={{ bottom: half, height: up }}
                    />
                  )}
                  {down > 0 && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-[10%] border-b-2 border-black transition-colors",
                        on ? "rounded-b-[16px] bg-black" : "bg-gradient-to-t from-[#f2f2f2] to-white/0",
                      )}
                      style={{ top: half, height: down }}
                    />
                  )}
                  {on && (
                    <span aria-hidden className="absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-500 bg-white" style={{ top: half }} />
                  )}
                </button>
              );
            })}
          </div>
          {shown !== null && !empty && <Tooltip buckets={columns} index={shown} daily={daily} />}
          {empty && (
            <p className="absolute inset-x-0 top-[30%] text-center text-sm text-[#5f5f5f]">Splits will show here after your first salary run.</p>
          )}
        </div>
        <div aria-hidden className="flex pt-4 text-[15px] text-[#414141]">
          {columns.map((b, i) => (
            <span key={b.start + i} className="flex-1 text-center">
              {bucketLabel(b.start, daily)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tooltip({ buckets, index, daily }: { buckets: Bucket[]; index: number; daily: boolean }) {
  const b = buckets[index];
  const prev = buckets[index - 1];
  const wChange = percentChange(b.wallets, prev?.wallets);
  const bChange = percentChange(b.beneficiaries, prev?.beneficiaries);
  const left = ((index + 1) / buckets.length) * 100;
  const flip = index >= buckets.length - 3; // keep it inside the plot near the right edge
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-[14%] z-10 w-[226px] rounded-[16px] border border-[#e9e9e9] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,0.08)]"
      style={flip ? { right: `calc(${100 - left}% + 12px)` } : { left: `calc(${left}% + 12px)` }}
    >
      <p className="text-sm text-[#414141]">{bucketTitle(b.start, daily)}</p>
      <p className="mt-3 flex items-center gap-2 text-lg text-[#171918]">
        <span className="size-2 rounded-full bg-brand-500" />+{formatNaira(b.wallets)}
        <Change value={wChange} good="up" />
      </p>
      <p className="mt-2 flex items-center gap-2 text-lg text-[#171918]">
        <span className="size-2 rounded-full bg-black" />-{formatNaira(b.beneficiaries)}
        <Change value={bChange} good="down" />
      </p>
    </div>
  );
}

function Change({ value, good }: { value: number | null; good: "up" | "down" }) {
  if (value === null) return null;
  const up = value >= 0;
  const positive = good === "up" ? up : !up;
  return (
    <span className={cn("flex items-center text-[13px]", positive ? "text-[#0f9523]" : "text-[#d92d20]")}>
      {up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {Math.abs(value).toFixed(1).replace(/\.0$/, "")}%
    </span>
  );
}

/** Nine empty months ending this month, so a new account still sees the chart frame. */
function placeholderBuckets(): Bucket[] {
  const [y, m] = toLagosISODate(new Date()).split("-").map(Number);
  return Array.from({ length: 9 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (8 - i), 1));
    const start = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    return { start, label: start, wallets: 0, beneficiaries: 0, inflow: 0 };
  });
}
