"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight, CircleDollarSign, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import * as api from "@/lib/api/endpoints";
import type { Transaction } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/money";
import { qk } from "@/lib/queries";
import { shortDate } from "./dashboard-data";

const TABS = [
  { id: "all", label: "All Transactions" },
  { id: "wallet", label: "Wallets" },
  { id: "beneficiary", label: "Beneficiaries" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const name = (t: Transaction) => t.destination ?? t.description ?? t.source ?? t.reference ?? "Transaction";
const category = (t: Transaction) => (typeof t.category === "string" ? t.category : t.category?.name) ?? (t.type === "salary" ? "Salary" : null);
const signed = (t: Transaction) => {
  const v = Number.isFinite(t.signedAmount) ? t.signedAmount : t.amount;
  const k = Math.round(Number(v) || 0);
  return `${k < 0 ? "-" : "+"}${formatNaira(Math.abs(k))}`;
};
const date = (iso: string) => (iso ? shortDate(iso) : "—");

export function RecentActivity() {
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const query = { type: tab, limit: 5, page: 1, ...(q ? { search: q } : {}) };
  const txns = useQuery({ queryKey: qk.txns(query), queryFn: () => api.transactions.list(query), placeholderData: keepPreviousData });
  const items = txns.data?.items ?? [];
  const total = txns.data?.total ?? 0;

  return (
    <section aria-labelledby="activity-title" className="rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2">
      <div className="flex flex-col gap-3 px-3 pt-3 pb-4 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="activity-title" className="text-lg text-ink">
          Recent Activity &amp; Splits
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block">
            <span className="sr-only">Search activity</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[#7c7c7c]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="h-10 w-full rounded-[12px] border border-[#e4e4e4] bg-white pr-3 pl-11 text-base placeholder:text-[#7c7c7c] transition-colors focus:border-brand-600 focus:outline-none focus:shadow-[var(--focus-line)] sm:w-[144px] xl:w-[144px]"
            />
          </label>
          <div role="tablist" aria-label="Filter activity" className="grid grid-cols-3 rounded-[12px] border border-[#e4e4e4] bg-[#f4f4f4] p-1 sm:flex">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-[9px] px-1.5 py-1 text-[13px] whitespace-nowrap text-ink transition-colors sm:px-2 sm:text-base",
                  tab === t.id ? "bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)]" : "hover:bg-white/60",
                )}
              >
                {t.id === "all" ? (
                  <>
                    <span className="sm:hidden">All</span>
                    <span className="hidden sm:inline">{t.label}</span>
                  </>
                ) : (
                  t.label
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-[#eeeeee] bg-white" aria-busy={txns.isFetching || undefined}>
        {txns.isPending ? (
          <div className="flex flex-col gap-3 p-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : txns.isError ? (
          <ErrorState error={txns.error} onRetry={() => txns.refetch()} />
        ) : (
          <>
            {/* Table from md up */}
            <table className="hidden w-full text-left md:table">
              <thead>
                <tr className="border-b border-[#eeeeee] text-[15px] text-[#5f5f5f]">
                  <th scope="col" className="py-4 pr-3 pl-6 font-normal">
                    Destination / Rule
                  </th>
                  <th scope="col" className="px-3 font-normal">
                    Category
                  </th>
                  <th scope="col" className="px-3 font-normal">
                    Date
                  </th>
                  <th scope="col" className="px-3 font-normal">
                    Status
                  </th>
                  <th scope="col" className="px-3 font-normal">
                    Amount
                  </th>
                  <th scope="col" className="w-12">
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id} className="border-b border-[#eeeeee] last:border-b-0 hover:bg-gray-50">
                    <td className="py-3 pr-3 pl-6">
                      <span className="flex items-center gap-4 text-base text-ink">
                        <CircleDollarSign className="size-5 shrink-0 text-brand-500" aria-hidden />
                        {name(t)}
                      </span>
                    </td>
                    <td className="px-3">{category(t) && <span className="rounded-[8px] border border-[#e4e4e4] px-3 py-1 text-base">{category(t)}</span>}</td>
                    <td className="px-3 text-base whitespace-nowrap">{date(t.createdAt)}</td>
                    <td className="px-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-3 text-base whitespace-nowrap text-brand-700">{signed(t)}</td>
                    <td className="pr-4">
                      <Link href={`/transactions?id=${t.id}`} className="grid size-8 place-items-center rounded-md hover:bg-gray-100 pop" aria-label={`View ${name(t)} details`}>
                        <ChevronRight className="size-5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Stacked rows on phones */}
            <ul className="divide-y divide-[#eeeeee] md:hidden">
              {items.map((t) => (
                <li key={t.id}>
                  <Link href={`/transactions?id=${t.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                    <CircleDollarSign className="size-5 shrink-0 text-brand-500" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-ink">{name(t)}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-[#5f5f5f]">
                        {category(t) && <span>{category(t)}</span>}
                        <span>{date(t.createdAt)}</span>
                        <StatusBadge status={t.status} />
                      </span>
                    </span>
                    <span className="text-[15px] whitespace-nowrap text-brand-700">{signed(t)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {!items.length && (
              <div className="px-4 py-12 text-center">
                <p className="text-xl text-black">{q ? "No matches" : "No activity yet"}</p>
                <p className="mt-1 text-base text-[#414141]">{q ? `Nothing matches “${q}”.` : "Activities will be displayed here."}</p>
              </div>
            )}
          </>
        )}
      </div>

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-2 text-[15px]">
          <span className="text-[#5f5f5f]">
            Showing {items.length} of {total} activity entr{total === 1 ? "y" : "ies"}
          </span>
          <Link href="/transactions" className="flex items-center gap-1 text-brand-700 hover:underline">
            View Full Ledger <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}
