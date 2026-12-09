"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Share } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type { Transaction } from "@/lib/api/types";
import { qk } from "@/lib/queries";
import { useUrlState } from "@/lib/use-url-state";
import { SearchBox, TableCard, TableFooter, Tabs, TxnTable } from "@/features/ledger/table";
import { TransactionDrawer } from "@/features/ledger/txn-drawer";

const LIMIT = 10;
const TABS = [
  { id: "all", label: "All" },
  { id: "wallet", label: "Wallet" },
  { id: "beneficiary", label: "Beneficiary" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Transactions (design: transactions-1 + the details drawer). Tab, search, page and open item live in the URL. */
export function TransactionsPage() {
  const url = useUrlState();
  const tab = (TABS.find((t) => t.id === url.get("type"))?.id ?? "all") as Tab;
  const search = url.get("q");
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const openId = url.get("id") || null;
  const [preview, setPreview] = useState<Transaction | null>(null);
  const [exporting, setExporting] = useState(false);

  const query = { type: tab, page, limit: LIMIT, ...(search ? { search } : {}) };
  const txns = useQuery({ queryKey: qk.txns(query), queryFn: () => api.transactions.list(query), placeholderData: keepPreviousData });
  const rows = txns.data?.items ?? [];
  const total = txns.data?.total ?? 0;
  const pages = txns.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));

  const exportCsv = async () => {
    setExporting(true);
    try {
      await api.transactions.exportCsv({ type: tab, ...(search ? { search } : {}) });
      toast.success("Statement downloaded");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "We couldn't export your statement. Try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Transactions"
        crumbs={[{ href: "/dashboard", label: "Dashboard" }, { label: "Transactions" }]}
        actions={
          <Button size="lg" onClick={exportCsv} loading={exporting} className="h-[60px] gap-2 px-6 text-base font-normal">
            <Share className="size-5" aria-hidden /> Export Statement CSV
          </Button>
        }
      />
      <PagePanel>
        <TableCard
          title="Transaction & Splits History"
          titleId="txn-title"
          tools={
            <>
              <SearchBox label="Search transactions" autoFocus={url.get("focus") === "search"} value={search} onChange={(v) => url.set({ q: v, page: null })} />
              <Tabs label="Filter transactions" value={tab} options={[...TABS]} onChange={(v) => url.set({ type: v === "all" ? null : v, page: null })} />
            </>
          }
          footer={<TableFooter shown={rows.length} total={total} page={page} pages={pages} onPage={(p) => url.set({ page: p === 1 ? null : p })} />}
        >
          <TxnTable
            rows={rows}
            loading={txns.isPending}
            error={txns.isError ? txns.error : undefined}
            onRetry={() => txns.refetch()}
            onOpen={(t) => {
              setPreview(t);
              url.set({ id: t.id }, "push");
            }}
            emptyTitle={search ? "No matches" : "No transactions yet"}
            emptyText={search ? `Nothing matches “${search}”.` : "Splits, transfers and salary credits will show here."}
          />
        </TableCard>
      </PagePanel>
      <TransactionDrawer id={openId} preview={preview?.id === openId ? preview : rows.find((r) => r.id === openId)} onClose={() => url.set({ id: null })} />
    </>
  );
}
