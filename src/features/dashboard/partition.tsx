"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/feedback";
import { formatNaira } from "@/lib/money";
import type { Summary } from "./dashboard-data";

/** "Salary Partition" donut: wallets (blue), beneficiaries (black), what's left (grey). */
export function SalaryPartition({ summary, loading }: { summary: Summary | null; loading: boolean }) {
  const p = summary?.partition;
  const wallets = p?.wallets ?? 0;
  const bens = p?.beneficiaries ?? 0;
  const salary = p?.salary ?? 0;
  const remaining = p?.remaining ?? Math.max(0, salary - wallets - bens);
  const total = salary || wallets + bens + remaining;
  const left = total ? Math.round((remaining / total) * 100) : null;

  return (
    <section aria-labelledby="partition-title" className="rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2">
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 id="partition-title" className="text-lg text-ink">
          Salary Partition
        </h2>
        <Link href="/split-rules" className="flex items-center gap-1 text-base text-brand-700 hover:underline">
          See rules <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>
      <div className="rounded-[20px] border border-[#eeeeee] bg-white px-4 pt-10 pb-5 sm:px-6">
        {loading ? (
          <Skeleton className="mx-auto size-[190px] rounded-full" />
        ) : (
          <Ring total={total} wallets={wallets} bens={bens} remaining={remaining} left={left} />
        )}
        <div className="mt-10 grid grid-cols-2 gap-2 sm:gap-4">
          <Stat href="/destinations?tab=wallets" bar="bg-brand-500" value={wallets} label="Wallets" />
          <Stat href="/destinations?tab=beneficiaries" bar="bg-black" value={bens} label="Beneficiaries" />
        </div>
      </div>
    </section>
  );
}

function Ring({ total, wallets, bens, remaining, left }: { total: number; wallets: number; bens: number; remaining: number; left: number | null }) {
  const r = 82;
  const c = 2 * Math.PI * r;
  const gap = total ? 0 : 0;
  // Starting at 12 o'clock and going clockwise: beneficiaries, then remaining, then wallets back to the top.
  const segs = total
    ? [
        { len: (bens / total) * c, color: "#191a19" },
        { len: (remaining / total) * c, color: "#e4e4e4" },
        { len: (wallets / total) * c, color: "#33a7f5" },
      ]
    : [
        { len: 0.14 * c, color: "#191a19" },
        { len: 0.3 * c, color: "#e4e4e4" },
        { len: 0.56 * c, color: "#33a7f5" },
      ];
  let offset = 0;
  const label = total
    ? `${formatNaira(remaining)} of salary remaining (${left}% left). Wallets ${formatNaira(wallets)}, beneficiaries ${formatNaira(bens)}.`
    : "No salary partition yet";
  return (
    <div role="img" aria-label={label} className="relative mx-auto size-[190px]">
      <svg viewBox="0 0 190 190" className="size-full -rotate-90" aria-hidden>
        {segs.map((s, i) => {
          const el = (
            <circle
              key={i}
              cx="95"
              cy="95"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={i === 1 ? 8 : 12}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, s.len - gap)} ${c}`}
              strokeDashoffset={-offset}
            />
          );
          offset += s.len;
          return el;
        })}
        <circle cx="95" cy="95" r="66" fill="none" stroke="#c2c2c2" strokeWidth="1" strokeDasharray="5 6" />
      </svg>
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] text-[#171918]">Salary Remaining</span>
        <span className="mt-1 text-2xl font-semibold text-[#171918]">{total ? formatNaira(remaining) : "₦0.0"}</span>
        <span className="mt-1 text-[11px] text-[#0f9523]">{left === null ? "-" : left}% Left</span>
      </div>
    </div>
  );
}

function Stat({ href, bar, value, label }: { href: string; bar: string; value: number; label: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-lg hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-700">
      <span aria-hidden className={`h-12 w-1 shrink-0 rounded-full ${bar}`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-[#171918] sm:text-xl">{value ? formatNaira(value) : "₦0.0"}</span>
        <span className="block text-sm text-[#5f5f5f]">{label}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
