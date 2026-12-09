"use client";

import { ArrowUp, ChevronRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/money";
import { shortDate, type Summary } from "./dashboard-data";
import { openProfile } from "./events";

const naira = (v: number | null, empty = "₦0.0") => (v === null || v === 0 ? empty : formatNaira(v));

export function StatCards({ summary, loading, accountName }: { summary: Summary | null; loading: boolean; accountName?: string | null }) {
  const [hidden, setHidden] = useState(false);
  const s = summary;
  const acct = s?.accountNumber ? `*****${s.accountNumber.slice(-4)}` : null;
  const rules = s?.allocation.activeRules ?? 0;
  const pct = s?.allocation.percentOfSalary;
  const status = s?.nextRun.fundStatus;

  return (
    <section aria-label="Balances" className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-2 md:px-9 xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] xl:gap-[21px] xl:py-[21px]">
      <div className="flex flex-col justify-center sm:col-span-2 xl:col-span-1 xl:pt-10">
        <h2 className="text-base text-ink">Salary Account Balance</h2>
        <div className="mt-2 flex items-center gap-4">
          {loading ? (
            <Skeleton className="h-12 w-56" />
          ) : (
            <p className="text-[40px] leading-none font-semibold tracking-tight text-[#171918] sm:text-[48px] xl:text-[56px]">
              {hidden ? "₦••••••" : naira(s?.balance ?? null, "₦0.00")}
            </p>
          )}
          <button
            type="button"
            onClick={() => setHidden((h) => !h)}
            aria-pressed={hidden}
            aria-label={hidden ? "Show balance" : "Hide balance"}
            className="grid size-10 place-items-center rounded-full hover:bg-gray-100 pop"
          >
            {hidden ? <EyeOff className="size-7" aria-hidden /> : <Eye className="size-7" aria-hidden />}
          </button>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-[#414141]">
          <span>
            {acct ? `${acct} ` : ""}
            {s?.accountName ?? accountName}
            {!acct && <span className="text-[#7c7c7c]"> · Account number pending</span>}
          </span>
          <button type="button" onClick={openProfile} className="text-brand-700 underline underline-offset-2 hover:text-brand-800">
            View Account Details
          </button>
        </p>
      </div>

      <Card title="Split Allocation" href="/split-rules" loading={loading} value={naira(s?.allocation.amount ?? null)}>
        <span>{rules ? `${rules} Split${rules === 1 ? "" : "s"} running` : "No set rule"}</span>
        <span className="flex items-center gap-1 text-[#0f9523]">
          <ArrowUp className="size-4" aria-hidden />
          {pct !== null && pct !== undefined && rules ? `${Math.round(pct)}% of Salary` : "-"}
        </span>
      </Card>

      <Card title="Total in Wallets" href="/destinations" loading={loading} value={naira(s?.wallets.total ?? null)}>
        <span>Active wallets</span>
        <span className="text-ink">
          {s?.wallets.withTarget ? `${s.wallets.withTarget} Target wallet${s.wallets.withTarget === 1 ? "" : "s"}` : s?.wallets.active ? `${s.wallets.active} wallet${s.wallets.active === 1 ? "" : "s"}` : "No wallet created"}
        </span>
      </Card>

      <Card
        title="Expected Next Split Run"
        href="/split-rules"
        loading={loading}
        value={s?.nextRun.date ? shortDate(s.nextRun.date) : "-"}
      >
        <span>Fund Status:</span>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[13px]",
            status === "available" ? "bg-success-bg text-success" : "bg-[#f7eded] text-[#af4b4b]",
          )}
        >
          {status === "available" ? "Available" : "Unavailable"}
        </span>
      </Card>
    </section>
  );
}


function Card({ title, href, value, loading, children }: { title: string; href: string; value: string; loading: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group flex min-h-[162px] flex-col rounded-[24px] bg-gradient-to-b from-[#ebf7ff] to-[#fafcff] p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    >
      <span className="flex items-center justify-between text-base text-ink">
        {title}
        <ChevronRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
      {loading ? (
        <Skeleton className="mt-7 h-9 w-40" />
      ) : (
        <span className="mt-7 truncate text-[32px] leading-10 font-semibold text-[#171918] xl:text-[34px]">{value}</span>
      )}
      <span className="mt-auto flex items-center justify-between gap-2 pt-3 text-[15px] whitespace-nowrap text-[#5f5f5f]">{children}</span>
    </Link>
  );
}
