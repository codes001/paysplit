"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import * as api from "@/lib/api/endpoints";
import type { Transaction } from "@/lib/api/types";
import { formatNaira } from "@/lib/money";
import { qk } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { useUrlState } from "@/lib/use-url-state";
import { goalPercent } from "@/features/ledger/format";
import { KindIcon, SearchBox, TableCard, TableFooter, Tabs, TxnTable } from "@/features/ledger/table";
import { TransactionDrawer } from "@/features/ledger/txn-drawer";
import { findRule, normaliseWallet } from "./data";
import { MoveModal } from "./move-modal";
import { GoalBar, LinkedRule, StatCard } from "./parts";
import { RuleDialog } from "./rule-dialog";
import { WalletFormModal } from "./wallet-form-modal";

const LIMIT = 10;
const FILTERS = [
  { id: "all", label: "All" },
  { id: "allocated", label: "Allocated" },
  { id: "moved", label: "Moved" },
] as const;

/** Wallet detail (design: destinations-2). */
export function WalletDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const raw = useQuery({ queryKey: qk.wallet(id), queryFn: () => api.wallets.get(id) });
  const w = normaliseWallet(raw.data);
  // Detail may not embed the rule; fall back to the rules list.
  const rules = useQuery({ queryKey: qk.rules({ limit: 100 }), queryFn: () => api.splitRules.list({ limit: 100 }), enabled: raw.isSuccess && !w?.ruleView });
  const rule = w?.ruleView ?? findRule(rules.data?.items, { walletId: id });
  const [edit, setEdit] = useState(false);
  const [move, setMove] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [del, setDel] = useState(false);

  const remove = useSafeMutation((_: void, key) => api.wallets.remove(id, key), {
    onSuccess: () => {
      for (const k of [qk.wallets, ["split-rules"], ["dashboard"]]) qc.invalidateQueries({ queryKey: k });
      toast.success("Wallet deleted");
      router.replace("/destinations");
    },
  });

  const name = w?.name ?? (raw.isPending ? "Wallet" : "Wallet not found");
  const pct = w ? goalPercent(w.balance, w.targetAmount, w.goalProgress) : null;

  return (
    <>
      <PageHeader title="Destinations" crumbs={[{ href: "/dashboard", label: "Dashboard" }, { href: "/destinations", label: "Destinations" }, { label: name }]} />
      <PagePanel>
        {raw.isError ? (
          <ErrorState error={raw.error} onRetry={() => raw.refetch()} />
        ) : (
          <div className="flex flex-col gap-6 p-2 sm:p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <Link href="/destinations" className="grid size-10 place-items-center rounded-lg hover:bg-gray-100 pop" aria-label="Back to destinations">
                  <ArrowLeft className="size-6" aria-hidden />
                </Link>
                {raw.isPending ? <Skeleton className="h-8 w-48" /> : <h2 className="text-2xl text-[#171918] sm:text-[28px]">{name}</h2>}
              </div>
              {w && (
                <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                  <button type="button" onClick={() => setDel(true)} className="lift flex h-12 items-center gap-2 rounded-[12px] px-3 text-base text-[#d92d20] hover:bg-red-50">
                    <Trash2 className="size-5" aria-hidden /> Delete
                  </button>
                  <button type="button" onClick={() => setEdit(true)} className="lift flex h-12 items-center gap-2 rounded-[12px] px-3 text-lg text-ink hover:bg-gray-100">
                    <Pencil className="size-5" aria-hidden /> Edit Wallet
                  </button>
                  <Button size="lg" className="h-12 gap-2 px-5 text-lg font-normal" onClick={() => setMove(true)}>
                    <span className="[&_span]:bg-transparent [&_span]:text-white">
                      <KindIcon kind="wallet" />
                    </span>
                    Move
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:gap-8">
              <StatCard title="Available Balance" value={w ? formatNaira(w.balance) : ""} sub="Available in wallet" loading={raw.isPending} />
              <StatCard title="Total Allocated" value={w ? formatNaira(w.totalAllocated) : ""} sub="Cumulative salary split" loading={raw.isPending} />
              <StatCard title="Total Moved back" value={w ? formatNaira(w.totalMovedBack) : ""} sub="Transferred to main salary" loading={raw.isPending} />
              <StatCard title="Goal Progress Target">
                <div className="mt-auto pt-6">{raw.isPending ? <Skeleton className="h-10 w-full" /> : <GoalBar percent={pct} target={w?.targetAmount ?? null} />}</div>
              </StatCard>
            </div>

            <section aria-labelledby="linked-rule-title" className="flex flex-col gap-4">
              <h3 id="linked-rule-title" className="px-1 text-2xl text-[#171918]">
                Linked Rule
              </h3>
              <LinkedRule rule={rule} loading={raw.isPending || (rules.isFetching && !rule)} onEdit={() => setRuleOpen(true)} onCreate={() => setRuleOpen(true)} />
            </section>

            <History id={id} />
          </div>
        )}
      </PagePanel>

      {w && (
        <>
          <WalletFormModal open={edit} onOpenChange={setEdit} wallet={w} />
          <MoveModal open={move} onOpenChange={setMove} walletId={w.id} walletName={w.name} balance={w.balance} />
          <RuleDialog open={ruleOpen} onOpenChange={setRuleOpen} rule={rule} destination={{ type: "wallet", id: w.id }} />
          <ConfirmDialog
            open={del}
            onOpenChange={(o) => {
              setDel(o);
              if (!o) remove.reset();
            }}
            title={`Delete ${w.name}?`}
            description={w.balance > 0 ? `This wallet still holds ${formatNaira(w.balance)}. Move it to your salary account first; only empty wallets can be deleted.` : "Its split rule will be deleted too. Past transactions stay in your history."}
            confirmLabel="Delete"
            danger
            busy={remove.isPending}
            error={remove.error}
            onConfirm={() => remove.mutate()}
          />
        </>
      )}
    </>
  );
}

function History({ id }: { id: string }) {
  const url = useUrlState();
  const filter = (FILTERS.find((f) => f.id === url.get("f"))?.id ?? "all") as "all" | "allocated" | "moved";
  const search = url.get("q");
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const [open, setOpen] = useState<Transaction | null>(null);
  const query = { filter, page, limit: LIMIT, ...(search ? { search } : {}) };
  const txns = useQuery({ queryKey: qk.walletTxns(id, query), queryFn: () => api.wallets.transactions(id, query), placeholderData: keepPreviousData });
  const rows = txns.data?.items ?? [];
  const total = txns.data?.total ?? 0;
  const pages = txns.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));
  return (
    <>
      <TableCard
        title="Wallet Transaction History"
        titleId="wallet-history-title"
        tools={
          <>
            <SearchBox label="Search this wallet's transactions" value={search} onChange={(v) => url.set({ q: v, page: null })} />
            <Tabs label="Filter wallet transactions" value={filter} options={[...FILTERS]} onChange={(v) => url.set({ f: v === "all" ? null : v, page: null })} />
          </>
        }
        footer={<TableFooter shown={rows.length} total={total} page={page} pages={pages} onPage={(p) => url.set({ page: p === 1 ? null : p })} />}
      >
        <TxnTable
          rows={rows}
          loading={txns.isPending}
          error={txns.isError ? txns.error : undefined}
          onRetry={() => txns.refetch()}
          onOpen={setOpen}
          emptyTitle={search ? "No matches" : "No transactions yet"}
          emptyText={search ? `Nothing matches “${search}”.` : "Splits into this wallet, and moves back to salary, will show here."}
        />
      </TableCard>
      <TransactionDrawer id={open?.id ?? null} preview={open} onClose={() => setOpen(null)} />
    </>
  );
}
