"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Pause, Pencil, Play, Plus, Trash2, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import * as api from "@/lib/api/endpoints";
import type { SplitRule } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/money";
import { MONEY_KEYS, qk, useWallets } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { useUrlState } from "@/lib/use-url-state";
import { ruleValue, tableDateTime } from "@/features/ledger/format";
import {
  SearchBox,
  TableCard,
  TableFooter,
  Tabs,
} from "@/features/ledger/table";
import { RuleDialog } from "@/features/destinations/rule-dialog";
import {
  destinationLabel,
  destinationName,
  normaliseRuleSummary,
  ruleAmount,
  segments,
  type Segment,
} from "./data";
import { RunNow } from "./run-now";

const LIMIT = 10;
const STATUSES = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
] as const;

const stripe = (fill: string, on: boolean) =>
  on
    ? `repeating-linear-gradient(135deg, ${fill} 0 7px, color-mix(in srgb, ${fill} 82%, white) 7px 10px)`
    : fill;

/** Split Rules (design: Split-Rules + split-rule-modal). */
export function SplitRulesPage() {
  const url = useUrlState();
  const qc = useQueryClient();
  const status = (STATUSES.find((s) => s.id === url.get("f"))?.id ?? "all") as
    "all" | "active" | "paused";
  const search = url.get("q");
  const page = Math.max(1, Number(url.get("page", "1")) || 1);
  const query = { status, page, limit: LIMIT, ...(search ? { search } : {}) };

  const summary = useQuery({
    queryKey: qk.rulesSummary,
    queryFn: api.splitRules.summary,
    select: normaliseRuleSummary,
  });
  const allRules = useQuery({
    queryKey: qk.rules({ limit: 100 }),
    queryFn: () => api.splitRules.list({ limit: 100 }),
  });
  const list = useQuery({
    queryKey: qk.rules(query),
    queryFn: () => api.splitRules.list(query),
    placeholderData: keepPreviousData,
  });
  const wallets = useWallets();
  const bens = useQuery({
    queryKey: qk.beneficiaries({ limit: 100 }),
    queryFn: () => api.beneficiaries.list({ limit: 100 }),
  });

  const [creating, setCreating] = useState(url.get("create") === "1");
  const [editing, setEditing] = useState<SplitRule | null>(null);
  const [deleting, setDeleting] = useState<SplitRule | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const refresh = () => {
    for (const k of [
      ["split-rules"],
      ["dashboard"],
      qk.wallets,
      ["beneficiaries"],
    ])
      qc.invalidateQueries({ queryKey: k });
  };
  const toggle = useSafeMutation(
    ({ id, to }: { id: string; to: "active" | "paused" }, key) =>
      api.splitRules.update(id, { status: to }, key),
    {
      onSuccess: (_, { to }) => {
        refresh();
        toast.success(
          to === "paused"
            ? "Rule paused. It's skipped until you resume it."
            : "Rule resumed",
        );
      },
      onError: (e) =>
        toast.error(
          e instanceof Error ? e.message : "Couldn't update the rule",
        ),
    },
  );
  const del = useSafeMutation(
    (id: string, key) => api.splitRules.remove(id, key),
    {
      onSuccess: () => {
        refresh();
        toast.success("Rule deleted");
        setDeleting(null);
      },
    },
  );

  const s = summary.data;
  const baseline = s?.baseline ?? 0;
  const segs = segments(
    (allRules.data?.items ?? []).map((r) => ({
      ...r,
      destinationName: destinationName(
        r as SplitRule & Record<string, unknown>,
        wallets.data ?? [],
        bens.data?.items ?? [],
      ),
    })),
    baseline,
  );
  const pct = baseline ? Math.round(((s?.allocated ?? 0) / baseline) * 100) : 0;
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = list.data?.totalPages ?? Math.max(1, Math.ceil(total / LIMIT));
  const walletList = wallets.data ?? [];
  const benList = bens.data?.items ?? [];
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));

  return (
    <>
      <PageHeader
        title="Split Rules"
        crumbs={[
          { href: "/dashboard", label: "Dashboard" },
          { label: "Split Rules" },
        ]}
        actions={
          <>
            <RunNow
              onDone={() =>
                MONEY_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: k }))
              }
              trigger={(open) => (
                <Button
                  variant="secondary"
                  size="lg"
                  className="h-[60px] gap-2 px-5 text-base font-normal"
                  onClick={open}
                >
                  <Zap className="size-5" aria-hidden /> Run Split Now
                </Button>
              )}
            />
            <Button
              size="lg"
              className="h-[60px] gap-2 px-6 text-base font-normal"
              onClick={() => setCreating(true)}
            >
              <Plus className="size-5" aria-hidden /> Add New Rule
            </Button>
          </>
        }
      />
      <PagePanel>
        <div className="flex flex-col gap-6">
          {/* Summary + allocation bar */}
          <section
            aria-labelledby="baseline-title"
            className="rounded-[24px] bg-gradient-to-b from-[#ebf7ff] to-[#fafcff] px-5 py-6 sm:px-10 sm:py-8"
          >
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id="baseline-title" className="text-base text-[#414141]">
                  Monthly Salary Baseline
                </h2>
                {summary.isPending ? (
                  <Skeleton className="mt-2 h-10 w-48" />
                ) : (
                  <p className="mt-1 text-[32px] leading-10 font-semibold text-[#171918] sm:text-[38px]">
                    {formatNaira(baseline)}
                  </p>
                )}
              </div>
              <dl className="flex gap-8 sm:gap-10 sm:pt-2">
                <div>
                  <dt className="text-sm text-[#414141] sm:text-base">
                    Total Allocated
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[#171918] sm:text-[26px]">
                    {s ? formatNaira(s.allocated) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-[#414141] sm:text-base">
                    Spend Account Remainder
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[#0f9523] sm:text-[26px]">
                    {s ? formatNaira(s.remainder) : "—"}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2 text-base">
              <p className="text-[#414141]">
                Allocation Progress:
                <span className="font-medium text-ink">{pct}% of Salary</span>
              </p>
              <p className="text-[#5f5f5f]">
                {s ? formatNaira(s.remainder) : "₦0"} unallocated
              </p>
            </div>
            <AllocationBar
              segs={segs}
              loading={summary.isPending || allRules.isPending}
            />
            <ul
              className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-base text-ink"
              aria-label="Legend"
            >
              {segs.map((g) => (
                <li key={g.id} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-3 rounded-full"
                    style={{ background: g.fill }}
                  />
                  {g.name}
                </li>
              ))}
              <li className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-3 rounded-full bg-[#d9d9d9]"
                />{" "}
                Spend Balance
              </li>
            </ul>
          </section>

          {/* Rules table */}
          <TableCard
            title="All Salary Rules"
            titleId="rules-title"
            tools={
              <>
                <SearchBox
                  label="Search rules"
                  value={search}
                  onChange={(v) => url.set({ q: v, page: null })}
                />
                <Tabs
                  label="Filter rules"
                  value={status}
                  options={[...STATUSES]}
                  onChange={(v) =>
                    url.set({ f: v === "all" ? null : v, page: null })
                  }
                />
              </>
            }
            footer={
              <TableFooter
                shown={rows.length}
                total={total}
                page={page}
                pages={pages}
                onPage={(p) => url.set({ page: p === 1 ? null : p })}
                noun={total === 1 ? "rule" : "rules"}
              />
            }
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
                  title={
                    search
                      ? "No matches"
                      : status === "paused"
                        ? "No paused rules"
                        : "No split rules yet"
                  }
                  description={
                    search
                      ? `Nothing matches “${search}”.`
                      : "A rule sends a fixed amount or a percentage of each salary to a wallet or beneficiary."
                  }
                  action={
                    !search && status !== "paused" ? (
                      <Button size="sm" onClick={() => setCreating(true)}>
                        Add New Rule
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <div className="relative hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[900px] text-left">
                    <thead>
                      <tr className="border-b border-[#eeeeee] text-[15px] text-[#5f5f5f]">
                        <th scope="col" className="w-12 py-4 pl-5">
                          <input
                            type="checkbox"
                            checked={allOn}
                            onChange={() =>
                              setSelected(
                                allOn
                                  ? new Set()
                                  : new Set(rows.map((r) => r.id)),
                              )
                            }
                            aria-label="Select all rules on this page"
                            className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                          />
                        </th>
                        {[
                          "Rule Name",
                          "Destination",
                          "Method",
                          "Date Created",
                          "Allocated This Month",
                        ].map((h) => (
                          <th key={h} scope="col" className="px-3 font-normal">
                            {h}
                          </th>
                        ))}
                        <th scope="col" className="pr-5 font-normal">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr
                          key={r.id}
                          className={cn(
                            "border-b border-[#eeeeee] text-base last:border-b-0 hover:bg-gray-50",
                            r.status === "paused"
                              ? "text-[#7c7c7c]"
                              : "text-ink",
                          )}
                        >
                          <td className="py-4 pl-5">
                            <input
                              type="checkbox"
                              checked={selected.has(r.id)}
                              onChange={() =>
                                setSelected((x) => {
                                  const n = new Set(x);
                                  if (n.has(r.id)) n.delete(r.id);
                                  else n.add(r.id);
                                  return n;
                                })
                              }
                              aria-label={`Select ${r.name}`}
                              className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                            />
                          </td>
                          <td className="px-3">
                            {r.name}
                            {r.status === "paused" && (
                              <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                                Paused
                              </span>
                            )}
                          </td>
                          <td className="px-3">
                            {destinationLabel(
                              r as SplitRule & Record<string, unknown>,
                              walletList,
                              benList,
                            )}
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            {ruleValue(r)}
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            {tableDateTime(r.createdAt)}
                          </td>
                          <td className="px-3 font-semibold whitespace-nowrap">
                            {r.status === "paused"
                              ? "₦0"
                              : formatNaira(ruleAmount(r, baseline))}
                          </td>
                          <td className="pr-4">
                            <RowActions
                              rule={r}
                              busy={toggle.isPending}
                              onToggle={() =>
                                toggle.mutate({
                                  id: r.id,
                                  to:
                                    r.status === "paused" ? "active" : "paused",
                                })
                              }
                              onEdit={() => setEditing(r)}
                              onDelete={() => setDeleting(r)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="divide-y divide-[#eeeeee] md:hidden">
                  {rows.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-[15px]",
                            r.status === "paused"
                              ? "text-[#7c7c7c]"
                              : "text-ink",
                          )}
                        >
                          {r.name}
                          {r.status === "paused" && " · Paused"}
                        </p>
                        <p className="truncate text-[13px] text-[#5f5f5f]">
                          {destinationLabel(
                            r as SplitRule & Record<string, unknown>,
                            walletList,
                            benList,
                          )}{" "}
                          · {ruleValue(r)}
                        </p>
                      </div>
                      <RowActions
                        rule={r}
                        busy={toggle.isPending}
                        onToggle={() =>
                          toggle.mutate({
                            id: r.id,
                            to: r.status === "paused" ? "active" : "paused",
                          })
                        }
                        onEdit={() => setEditing(r)}
                        onDelete={() => setDeleting(r)}
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </TableCard>
        </div>
      </PagePanel>

      <RuleDialog open={creating} onOpenChange={setCreating} />
      <RuleDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        rule={editing}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => {
          if (!o) {
            setDeleting(null);
            del.reset();
          }
        }}
        title={`Delete “${deleting?.name ?? "rule"}”?`}
        description="Future salaries won't be split by this rule. Money already moved stays where it is."
        confirmLabel="Delete"
        danger
        busy={del.isPending}
        error={del.error}
        onConfirm={() => deleting && del.mutate(deleting.id)}
      />
    </>
  );
}

function AllocationBar({
  segs,
  loading,
}: {
  segs: Segment[];
  loading: boolean;
}) {
  if (loading)
    return <Skeleton className="mt-3 h-[26px] w-full rounded-full" />;
  const label = segs.length
    ? segs.map((g) => `${g.name} ${g.percent.toFixed(1)}%`).join(", ")
    : "No active rules";
  return (
    <div
      role="img"
      aria-label={`Allocation of salary: ${label}`}
      className="mt-3 flex h-[26px] w-full overflow-hidden rounded-full bg-[#efefef]"
    >
      {segs.map((g) => (
        <span
          key={g.id}
          title={`${g.name}: ${formatNaira(g.amount)}`}
          className="h-full shrink-0"
          style={{
            width: `${Math.min(100, g.percent)}%`,
            background: stripe(g.fill, g.stripe),
          }}
        />
      ))}
    </div>
  );
}

function RowActions({
  rule,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  rule: SplitRule;
  busy: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const btn =
    "grid size-9 place-items-center rounded-md hover:bg-gray-100 pop disabled:opacity-50";
  const paused = rule.status === "paused";
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        className={btn}
        aria-label={paused ? `Resume ${rule.name}` : `Pause ${rule.name}`}
        title={paused ? "Resume" : "Pause"}
      >
        {paused ? (
          <Play className="size-5" aria-hidden />
        ) : (
          <Pause className="size-5" aria-hidden />
        )}
      </button>
      <button
        type="button"
        onClick={onEdit}
        className={btn}
        aria-label={`Edit ${rule.name}`}
        title="Edit"
      >
        <Pencil className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className={cn(btn, "text-[#d92d20] hover:bg-red-50")}
        aria-label={`Delete ${rule.name}`}
        title="Delete"
      >
        <Trash2 className="size-5" aria-hidden />
      </button>
    </div>
  );
}
