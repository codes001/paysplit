"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import * as api from "@/lib/api/endpoints";
import type { Beneficiary, DestinationType, Transaction } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { nextPayday } from "@/lib/dates";
import { formatNaira } from "@/lib/money";
import { qk, useCategories, useWallets } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { useUrlState } from "@/lib/use-url-state";
import { ACCENTS, WalletGlyph } from "@/features/dashboard/wallet-list";
import { createdDate, dayMonth, goalPercent, maskAccount } from "@/features/ledger/format";
import { SearchBox, TableCard, TableFooter, Tabs, TxnTable } from "@/features/ledger/table";
import { TransactionDrawer } from "@/features/ledger/txn-drawer";
import { BeneficiaryFormModal } from "./beneficiary-form-modal";
import { normaliseBeneficiary, normaliseWallet, type BeneficiaryView, type WalletView } from "./data";
import { GoalBar } from "./parts";
import { RuleDialog } from "./rule-dialog";
import { WalletFormModal } from "./wallet-form-modal";

const LIMIT = 10;

/** Destinations (design: destinations-1 wallets tab, destinations-3 beneficiary tab). */
export function DestinationsPage() {
  const url = useUrlState();
  const tab = url.get("tab") === "beneficiaries" ? "beneficiaries" : "wallets";
  const [walletOpen, setWalletOpen] = useState(url.get("create") === "wallet");
  const [benOpen, setBenOpen] = useState(url.get("create") === "beneficiary");
  const [ruleFor, setRuleFor] = useState<{ type: DestinationType; id: string } | null>(null);

  return (
    <>
      <PageHeader title="Destinations" crumbs={[{ href: "/dashboard", label: "Dashboard" }, { label: "Destinations" }]} />
      <PagePanel>
        <div className="flex flex-wrap items-center justify-between gap-3 p-2 sm:px-3 sm:pt-2 sm:pb-5">
          <Tabs
            label="Destination type"
            value={tab}
            onChange={(v) => url.set({ tab: v === "wallets" ? null : v, page: null, q: null, f: null })}
            options={[
              { id: "wallets", label: "Wallets" },
              { id: "beneficiaries", label: "Beneficiary" },
            ]}
          />
          {tab === "wallets" ? (
            <Button size="lg" className="h-12 gap-2 px-5 text-base font-normal" onClick={() => setWalletOpen(true)}>
              <Plus className="size-5" aria-hidden /> Create Wallet
            </Button>
          ) : (
            <Button size="lg" className="h-12 gap-2 px-5 text-base font-normal" onClick={() => setBenOpen(true)}>
              <Plus className="size-5" aria-hidden /> Add beneficiary
            </Button>
          )}
        </div>
        {tab === "wallets" ? <WalletsTab onCreate={() => setWalletOpen(true)} /> : <BeneficiariesTab onAdd={() => setBenOpen(true)} />}
      </PagePanel>

      <WalletFormModal open={walletOpen} onOpenChange={setWalletOpen} onCreateRule={(id) => setRuleFor({ type: "wallet", id })} />
      <BeneficiaryFormModal open={benOpen} onOpenChange={setBenOpen} onCreateRule={(id) => setRuleFor({ type: "beneficiary", id })} />
      <RuleDialog open={!!ruleFor} onOpenChange={(o) => !o && setRuleFor(null)} destination={ruleFor} />
    </>
  );
}

/* ───────────── Wallets tab ───────────── */

function WalletsTab({ onCreate }: { onCreate: () => void }) {
  const wallets = useWallets();
  const categories = useCategories().data ?? [];
  const list = (wallets.data ?? []).map(normaliseWallet).filter((w): w is WalletView => !!w);
  const catName = (w: WalletView) => w.categoryName ?? categories.find((c) => c.id === w.categoryId)?.name ?? "";

  return (
    <div className="flex flex-col gap-6">
      {wallets.isPending ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[270px] rounded-[24px]" />
          ))}
        </div>
      ) : wallets.isError ? (
        <ErrorState error={wallets.error} onRetry={() => wallets.refetch()} />
      ) : list.length ? (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((w) => (
            <li key={w.id} className="min-w-0">
              <WalletCard w={w} category={catName(w)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[24px] border border-dashed border-[#e4e4e4]">
          <EmptyState
            title="No wallet yet"
            description="Wallets hold the parts of your salary you set aside — rent, savings, a trip."
            action={
              <Button size="sm" onClick={onCreate}>
                Create Wallet
              </Button>
            }
          />
        </div>
      )}
      <WalletActivity />
    </div>
  );
}

function WalletCard({ w, category }: { w: WalletView; category: string }) {
  const a = ACCENTS[w.accentColor] ?? ACCENTS.blue;
  const pct = goalPercent(w.balance, w.targetAmount, w.goalProgress);
  return (
    <article className="flex h-full flex-col rounded-[24px] p-6 sm:p-8" style={{ background: `linear-gradient(180deg, ${a.tint} 0%, #ffffff 100%)` }} aria-label={w.name}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-[6px] text-white" style={{ background: a.tile }}>
          <WalletGlyph text={`${category} ${w.name}`} className="size-8" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-xl text-[#171918]">{w.name}</h3>
          <p className="truncate text-sm text-[#5f5f5f]">{category}</p>
        </div>
        <p className="w-full text-[28px] leading-9 whitespace-nowrap text-[#171918] min-[420px]:w-auto sm:text-[32px] xl:text-[28px] 2xl:text-[34px]">{formatNaira(w.balance)}</p>
      </div>
      <div className="mt-10">
        <GoalBar percent={pct} target={w.targetAmount} />
      </div>
      <div className="mt-10 flex items-center justify-between border-t border-dashed border-[#d4d4d4] pt-8 text-base">
        <span className="text-[#5f5f5f]">
          Created:&nbsp;&nbsp;{createdDate(w.createdAt)}
        </span>
        <Link href={`/destinations/wallets/${w.id}`} className="flex items-center gap-1 text-sm font-medium text-ink hover:underline">
          View wallet <ArrowRight className="size-4" aria-hidden />
          <span className="sr-only">{w.name}</span>
        </Link>
      </div>
    </article>
  );
}

const DIRECTIONS = [
  { id: "all", label: "All" },
  { id: "in", label: "Money in" },
  { id: "out", label: "Money out" },
] as const;

function WalletActivity() {
  const url = useUrlState();
  const direction = (DIRECTIONS.find((d) => d.id === url.get("f"))?.id ?? "all") as "all" | "in" | "out";
  const search = url.get("q");
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const [open, setOpen] = useState<Transaction | null>(null);
  const query = { direction, page, limit: LIMIT, ...(search ? { search } : {}) };
  const activity = useQuery({ queryKey: qk.walletActivity(query), queryFn: () => api.wallets.activity(query), placeholderData: keepPreviousData });
  const rows = activity.data?.items ?? [];
  const total = activity.data?.total ?? 0;
  const pages = activity.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));

  return (
    <>
      <TableCard
        title="All Wallet Activity"
        titleId="wallet-activity-title"
        tools={
          <>
            <SearchBox label="Search wallet activity" value={search} onChange={(v) => url.set({ q: v, page: null })} />
            <Tabs label="Filter wallet activity" value={direction} options={[...DIRECTIONS]} onChange={(v) => url.set({ f: v === "all" ? null : v, page: null })} />
          </>
        }
        footer={<TableFooter shown={rows.length} total={total} page={page} pages={pages} onPage={(p) => url.set({ page: p === 1 ? null : p })} />}
      >
        <TxnTable
          rows={rows}
          loading={activity.isPending}
          error={activity.isError ? activity.error : undefined}
          onRetry={() => activity.refetch()}
          onOpen={setOpen}
          emptyTitle={search ? "No matches" : "No wallet activity yet"}
          emptyText={search ? `Nothing matches “${search}”.` : "Money split into your wallets, and moved back, will show here."}
        />
      </TableCard>
      <TransactionDrawer id={open?.id ?? null} preview={open} onClose={() => setOpen(null)} />
    </>
  );
}

/* ───────────── Beneficiaries tab ───────────── */

const STATUSES = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
] as const;

function BeneficiariesTab({ onAdd }: { onAdd: () => void }) {
  const url = useUrlState();
  const qc = useQueryClient();
  const status = (STATUSES.find((s) => s.id === url.get("f"))?.id ?? "all") as "all" | "active" | "paused";
  const search = url.get("q");
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const query = { status, page, limit: LIMIT, ...(search ? { search } : {}) };
  const list = useQuery({ queryKey: qk.beneficiaries(query), queryFn: () => api.beneficiaries.list(query), placeholderData: keepPreviousData });
  const income = useQuery({ queryKey: qk.income, queryFn: api.setup.getIncome });
  const categories = useCategories().data ?? [];
  const rows = (list.data?.items ?? []).map(normaliseBeneficiary).filter((b): b is BeneficiaryView => !!b);
  const total = list.data?.total ?? 0;
  const pages = list.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));
  const payday = Number(income.data?.paydayDay);
  const next = Number.isInteger(payday) && payday >= 1 && payday <= 31 ? dayMonth(nextPayday(payday)) : "—";
  const [editing, setEditing] = useState<Beneficiary | null>(null);
  const [deleting, setDeleting] = useState<BeneficiaryView | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const del = useSafeMutation((id: string, key) => api.beneficiaries.remove(id, key), {
    onSuccess: () => {
      for (const k of [["beneficiaries"], ["split-rules"], ["dashboard"]]) qc.invalidateQueries({ queryKey: k });
      toast.success("Beneficiary deleted");
      setDeleting(null);
    },
  });

  const catName = (b: BeneficiaryView) => b.categoryName ?? categories.find((c) => c.id === b.categoryId)?.name ?? null;
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <>
      <TableCard
        title="All Beneficiary"
        titleId="beneficiaries-title"
        tools={
          <>
            <SearchBox label="Search beneficiaries" value={search} onChange={(v) => url.set({ q: v, page: null })} />
            <Tabs label="Filter beneficiaries" value={status} options={[...STATUSES]} onChange={(v) => url.set({ f: v === "all" ? null : v, page: null })} />
          </>
        }
        footer={<TableFooter shown={rows.length} total={total} page={page} pages={pages} onPage={(p) => url.set({ page: p === 1 ? null : p })} noun={total === 1 ? "beneficiary" : "beneficiaries"} />}
      >
        {list.isPending ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !rows.length ? (
          <div className="py-6">
            <EmptyState
              title={search ? "No matches" : "No beneficiaries yet"}
              description={search ? `Nothing matches “${search}”.` : "Add someone you pay every month, like your landlord or family."}
              action={
                !search && (
                  <Button size="sm" onClick={onAdd}>
                    Add beneficiary
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="relative hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] text-left">
                <thead>
                  <tr className="border-b border-[#eeeeee] text-[15px] text-[#5f5f5f]">
                    <th scope="col" className="w-12 py-4 pl-5">
                      <input
                        type="checkbox"
                        checked={allOn}
                        onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))}
                        aria-label="Select all beneficiaries on this page"
                        className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                      />
                    </th>
                    {["Recipient / Entity", "Bank Name", "Account Number", "Category", "Next split"].map((h) => (
                      <th key={h} scope="col" className="px-3 font-normal">
                        {h}
                      </th>
                    ))}
                    <th scope="col" className="pr-5 text-right font-normal">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b) => (
                    <tr key={b.id} className="border-b border-[#eeeeee] text-base text-ink last:border-b-0 hover:bg-gray-50">
                      <td className="py-3.5 pl-5">
                        <input
                          type="checkbox"
                          checked={selected.has(b.id)}
                          onChange={() =>
                            setSelected((s) => {
                              const n = new Set(s);
                              if (n.has(b.id)) n.delete(b.id);
                              else n.add(b.id);
                              return n;
                            })
                          }
                          aria-label={`Select ${b.accountName}`}
                          className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                        />
                      </td>
                      <td className="px-3">
                        <Link href={`/destinations/beneficiaries/${b.id}`} className="hover:underline">
                          {b.accountName}
                        </Link>
                      </td>
                      <td className="px-3">{b.bankName}</td>
                      <td className="px-3 tabular-nums">{maskAccount(b.accountNumber)}</td>
                      <td className="px-3">{catName(b) && <span className="inline-block rounded-[8px] border border-[#e4e4e4] bg-[#fcfcfc] px-3 py-1 whitespace-nowrap">{catName(b)}</span>}</td>
                      <td className={cn("px-3", b.status === "paused" ? "text-[#7c7c7c]" : "font-semibold")}>{b.status === "paused" ? "Paused" : next}</td>
                      <td className="pr-4">
                        <RowActions b={b} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[#eeeeee] md:hidden">
              {rows.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                  <Link href={`/destinations/beneficiaries/${b.id}`} className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-ink">{b.accountName}</span>
                    <span className="block truncate text-[13px] text-[#5f5f5f]">
                      {b.bankName} · {maskAccount(b.accountNumber)} · {b.status === "paused" ? "Paused" : `Next ${next}`}
                    </span>
                  </Link>
                  <RowActions b={b} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </TableCard>

      <BeneficiaryFormModal open={!!editing} onOpenChange={(o) => !o && setEditing(null)} beneficiary={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => {
          if (!o) {
            setDeleting(null);
            del.reset();
          }
        }}
        title={`Delete ${deleting?.accountName ?? "beneficiary"}?`}
        description="Their split rule will be deleted too, so future salaries won't pay them. Past transfers stay in your history."
        confirmLabel="Delete"
        danger
        busy={del.isPending}
        error={del.error}
        onConfirm={() => deleting && del.mutate(deleting.id)}
      />
    </>
  );
}

function RowActions({ b, onEdit, onDelete }: { b: BeneficiaryView; onEdit: () => void; onDelete: () => void }) {
  const btn = "grid size-9 place-items-center rounded-md hover:bg-gray-100 pop";
  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/destinations/beneficiaries/${b.id}`} className={btn} aria-label={`View ${b.accountName}`}>
        <Eye className="size-5" aria-hidden />
      </Link>
      <button type="button" onClick={onEdit} className={btn} aria-label={`Edit ${b.accountName}`}>
        <Pencil className="size-5" aria-hidden />
      </button>
      <button type="button" onClick={onDelete} className={cn(btn, "text-[#d92d20] hover:bg-red-50")} aria-label={`Delete ${b.accountName}`}>
        <Trash2 className="size-5" aria-hidden />
      </button>
    </div>
  );
}
