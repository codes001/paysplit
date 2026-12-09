"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CopyIcon } from "@/components/ui/copy-icon";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import * as api from "@/lib/api/endpoints";
import type { Transaction } from "@/lib/api/types";
import { formatNaira } from "@/lib/money";
import { qk, useCategories } from "@/lib/queries";
import { useUrlState } from "@/lib/use-url-state";
import { downloadReceipt } from "@/features/ledger/receipt";
import { TableCard, TableFooter, TxnTable } from "@/features/ledger/table";
import { TransactionDrawer } from "@/features/ledger/txn-drawer";
import { findRule, normaliseBeneficiary } from "./data";
import { LinkedRule, StatCard } from "./parts";
import { RuleDialog } from "./rule-dialog";

const LIMIT = 10;

/** Beneficiary detail (design: destinations-4). */
export function BeneficiaryDetail() {
  const { id } = useParams<{ id: string }>();
  const raw = useQuery({ queryKey: qk.beneficiary(id), queryFn: () => api.beneficiaries.get(id) });
  const b = normaliseBeneficiary(raw.data);
  const categories = useCategories().data ?? [];
  const rules = useQuery({ queryKey: qk.rules({ limit: 100 }), queryFn: () => api.splitRules.list({ limit: 100 }), enabled: raw.isSuccess && !b?.ruleView });
  const rule = b?.ruleView ?? findRule(rules.data?.items, { beneficiaryId: id });
  const [ruleOpen, setRuleOpen] = useState(false);
  const name = b?.accountName ?? (raw.isPending ? "Beneficiary" : "Beneficiary not found");
  const category = b ? (b.categoryName ?? categories.find((c) => c.id === b.categoryId)?.name ?? "—") : "—";

  return (
    <>
      <PageHeader title="Destinations" crumbs={[{ href: "/dashboard", label: "Dashboard" }, { href: "/destinations?tab=beneficiaries", label: "Destinations" }, { label: name }]} />
      <PagePanel>
        {raw.isError ? (
          <ErrorState error={raw.error} onRetry={() => raw.refetch()} />
        ) : (
          <div className="flex flex-col gap-6 p-2 sm:p-3">
            <div className="flex items-center gap-4">
              <Link href="/destinations?tab=beneficiaries" className="grid size-10 place-items-center rounded-lg hover:bg-gray-100 pop" aria-label="Back to beneficiaries">
                <ArrowLeft className="size-6" aria-hidden />
              </Link>
              {raw.isPending ? <Skeleton className="h-8 w-48" /> : <h2 className="text-2xl text-[#171918] sm:text-[28px]">{name}</h2>}
              {b?.status === "paused" && <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">Paused</span>}
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,388px)_minmax(0,1fr)] xl:items-start">
              <aside className="flex flex-col gap-5 rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2 pb-2">
                <StatCard title="Total Allocated" href="/transactions?type=beneficiary" value={b ? formatNaira(b.totalAllocated) : ""} sub="Cumulative salary split" loading={raw.isPending} />
                <h3 className="px-4 pt-6 text-2xl text-[#171918]">Linked Rule</h3>
                <LinkedRule rule={rule} layout="stack" loading={raw.isPending || (rules.isFetching && !rule)} onEdit={() => setRuleOpen(true)} onCreate={() => setRuleOpen(true)} />
                <div className="rounded-[20px] border border-[#e9e9e9] bg-white p-5 sm:p-6">
                  {raw.isPending || !b ? (
                    <Skeleton className="h-60 w-full" />
                  ) : (
                    <dl className="flex flex-col gap-5">
                      <div>
                        <div className="flex items-start justify-between">
                          <dt className="text-base text-gray-500">Account Number:</dt>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard.writeText(b.accountNumber).then(() => toast.success("Account number copied"))}
                            className="grid size-9 place-items-center rounded-md hover:bg-gray-50 pop"
                            aria-label="Copy account number"
                          >
                            <CopyIcon color="#000" className="size-7" />
                          </button>
                        </div>
                        <dd className="text-[36px] leading-tight text-black tabular-nums sm:text-[40px]">{b.accountNumber}</dd>
                      </div>
                      <Item k="Account Name:" v={b.accountName} />
                      <Item k="Bank Name:" v={b.bankName || "—"} />
                      <Item k="Category" v={category} />
                      <Item k="Narration:" v={b.narration || "—"} />
                    </dl>
                  )}
                </div>
              </aside>
              <Transfers id={id} />
            </div>
          </div>
        )}
      </PagePanel>
      {b && <RuleDialog open={ruleOpen} onOpenChange={setRuleOpen} rule={rule} destination={{ type: "beneficiary", id: b.id }} />}
    </>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-base text-gray-500">{k}</dt>
      <dd className="mt-0.5 text-lg break-words text-black">{v}</dd>
    </div>
  );
}

function Transfers({ id }: { id: string }) {
  const url = useUrlState();
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const [open, setOpen] = useState<Transaction | null>(null);
  const query = { page, limit: LIMIT };
  const txns = useQuery({ queryKey: qk.beneficiaryTxns(id, query), queryFn: () => api.beneficiaries.transactions(id, query), placeholderData: keepPreviousData });
  const rows = txns.data?.items ?? [];
  const total = txns.data?.total ?? 0;
  const pages = txns.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));
  return (
    <>
      <TableCard
        title="Transfer History"
        titleId="transfer-history-title"
        footer={<TableFooter shown={rows.length} total={total} page={page} pages={pages} onPage={(p) => url.set({ page: p === 1 ? null : p })} noun={total === 1 ? "transfer" : "transfers"} />}
      >
        <TxnTable
          rows={rows}
          loading={txns.isPending}
          error={txns.isError ? txns.error : undefined}
          onRetry={() => txns.refetch()}
          onOpen={setOpen}
          action="receipt"
          compactDate
          onReceipt={(t) => downloadReceipt(t).catch(() => toast.error("We couldn't create the receipt. Try again."))}
          emptyTitle="No transfers yet"
          emptyText="Payouts to this beneficiary will show here after your next salary split."
        />
      </TableCard>
      <TransactionDrawer id={open?.id ?? null} preview={open} onClose={() => setOpen(null)} />
    </>
  );
}
