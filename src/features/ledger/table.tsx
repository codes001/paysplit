"use client";

import { ChevronLeft, ChevronRight, Search, Share } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import type { Transaction } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { AMOUNT_COLOR, amountLabel, pageList, rowsToCsv, tableDateTime, txnCategory, txnKind, txnName, type TxnKind } from "./format";

/* ───────────── Card shell: title, search and tabs (design: "Transaction & Splits History") ───────────── */

export function TableCard({
  title,
  titleId,
  tools,
  children,
  footer,
  className,
}: {
  title: string;
  titleId: string;
  tools?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={titleId} className={cn("rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2", className)}>
      <div className="flex flex-col gap-3 px-3 pt-3 pb-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <h2 id={titleId} className="text-xl text-ink">
          {title}
        </h2>
        {tools && <div className="flex flex-col gap-3 sm:flex-row sm:items-center">{tools}</div>}
      </div>
      <div className="overflow-hidden rounded-[20px] border border-[#eeeeee] bg-white">{children}</div>
      {footer}
    </section>
  );
}

/** Debounced search box (300 ms). */
export function SearchBox({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  const [text, setText] = useState(value);
  useEffect(() => {
    if (text.trim() === value) return;
    const t = setTimeout(() => onChange(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text, value, onChange]);
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[#7c7c7c]" />
      <input
        type="search"
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search"
        className="h-11 w-full rounded-[12px] border border-[#e4e4e4] bg-white pr-3 pl-11 text-base placeholder:text-[#7c7c7c] transition-colors focus:border-brand-600 focus:outline-none focus:shadow-[var(--focus-line)] sm:w-[200px]"
      />
    </label>
  );
}

/** Segmented tabs (white pill on grey), as in every table header. */
export function Tabs<T extends string>({ value, onChange, options, label, tone = "neutral" }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string; tone?: "neutral" | "brand" }) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-[12px] border border-[#e4e4e4] bg-[#f4f4f4] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          type="button"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "flex-1 rounded-[9px] px-3 py-1.5 text-[15px] whitespace-nowrap text-ink transition-colors sm:flex-none sm:text-base",
            value === o.id ? (tone === "brand" ? "bg-[#ebf6fe] text-brand-700" : "bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)]") : tone === "brand" ? "text-[#5f5f5f] hover:bg-white/60" : "hover:bg-white/60",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ───────────── Icons ───────────── */

const TINT: Record<TxnKind, string> = { wallet: "bg-[#ebf6fe] text-brand-500", beneficiary: "bg-[#fdeceb] text-[#e2453c]", salary: "bg-[#e8f6ea] text-[#0f9523]" };

/** Circular-arrow "$" glyph from the tables, tinted by kind. */
export function KindIcon({ kind }: { kind: TxnKind }) {
  return (
    <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full", TINT[kind])}>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M20 12a8 8 0 1 1-3.2-6.4" />
        <path d="M17.5 2.5v3.6h-3.6" />
        <path d="M14 9.4c-.4-.6-1.1-.9-2-.9-1.2 0-2 .6-2 1.4 0 2 4 1 4 3 0 .8-.9 1.4-2 1.4-1 0-1.7-.4-2-1M12 7.2v1.3m0 7v1.3" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

/* ───────────── Transaction table ───────────── */

export type TxnTableProps = {
  rows: Transaction[];
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  onOpen: (t: Transaction) => void;
  /** Row action: chevron (open details) or export icon (receipt), per design. */
  action?: "open" | "receipt";
  onReceipt?: (t: Transaction) => void;
  emptyTitle?: string;
  emptyText?: string;
  compactDate?: boolean;
};

export function TxnTable({ rows, loading, error, onRetry, onOpen, action = "open", onReceipt, emptyTitle = "No transactions yet", emptyText = "Splits and transfers will show here.", compactDate }: TxnTableProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Drop selections that are no longer on screen (page, tab or search changed).
  const ids = rows.map((r) => r.id).join("|");
  const [lastIds, setLastIds] = useState(ids);
  if (ids !== lastIds) {
    setLastIds(ids);
    setSelected(new Set());
  }

  if (loading)
    return (
      <div className="flex flex-col gap-3 p-4" aria-busy>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!rows.length)
    return (
      <div className="py-6">
        <EmptyState title={emptyTitle} description={emptyText} />
      </div>
    );

  const all = rows.every((r) => selected.has(r.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const exportSelected = () => {
    const blob = new Blob([rowsToCsv(rows.filter((r) => selected.has(r.id)))], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `paysplit-selected-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {selected.size > 0 && (
        <div className="flex items-center gap-4 border-b border-[#eeeeee] bg-brand-50 px-4 py-2 text-sm" role="status">
          <span>{selected.size} selected</span>
          <button type="button" onClick={exportSelected} className="flex items-center gap-1 font-medium text-brand-700 hover:underline">
            <Share className="size-4" aria-hidden /> Export selected
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="text-[#5f5f5f] hover:underline">
            Clear
          </button>
        </div>
      )}
      <div className="relative hidden overflow-x-auto md:block">
        <table className={cn("w-full text-left", compactDate ? "min-w-[700px]" : "min-w-[860px]")}>
          <thead>
            <tr className="border-b border-[#eeeeee] text-[15px] text-[#5f5f5f]">
              <th scope="col" className="w-12 py-4 pl-5">
                <input
                  type="checkbox"
                  checked={all}
                  onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))}
                  aria-label="Select all rows on this page"
                  className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                />
              </th>
              {["Reference", "Destination", "Category", "Date", "Status", "Amount"].map((h) => (
                <th key={h} scope="col" className="px-3 font-normal">
                  {h}
                </th>
              ))}
              <th scope="col" className="w-14">
                <span className="sr-only">{action === "receipt" ? "Receipt" : "Details"}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const kind = txnKind(t);
              const cat = txnCategory(t);
              return (
                <tr key={t.id} className="border-b border-[#eeeeee] text-base text-ink last:border-b-0 hover:bg-gray-50">
                  <td className="py-3.5 pl-5">
                    <input
                      type="checkbox"
                      checked={selected.has(t.id)}
                      onChange={() => toggle(t.id)}
                      aria-label={`Select ${t.reference ?? txnName(t)}`}
                      className="size-4 rounded border-[#d0d5dd] accent-brand-650"
                    />
                  </td>
                  <td className="px-3 whitespace-nowrap">{t.reference ?? "—"}</td>
                  <td className={cn("px-3", compactDate ? "max-w-[190px]" : "max-w-[260px]")}>
                    <span className="flex items-center gap-3">
                      <KindIcon kind={kind} />
                      <span className="truncate">{txnName(t)}</span>
                    </span>
                  </td>
                  <td className="px-3">{cat && <span className="inline-block rounded-[8px] border border-[#e4e4e4] bg-[#fcfcfc] px-3 py-1 whitespace-nowrap">{cat}</span>}</td>
                  <td className="px-3 whitespace-nowrap">{compactDate ? tableDateTime(t.createdAt).split(" | ")[0] : tableDateTime(t.createdAt)}</td>
                  <td className="px-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className={cn("px-3 whitespace-nowrap", AMOUNT_COLOR[kind])}>{amountLabel(t)}</td>
                  <td className="pr-4">
                    {action === "receipt" ? (
                      <button type="button" onClick={() => onReceipt?.(t)} className="grid size-9 place-items-center rounded-md hover:bg-gray-100 pop" aria-label={`Download receipt for ${t.reference ?? txnName(t)}`}>
                        <Share className="size-5" aria-hidden />
                      </button>
                    ) : (
                      <button type="button" onClick={() => onOpen(t)} className="grid size-9 place-items-center rounded-md hover:bg-gray-100 pop" aria-label={`View details of ${t.reference ?? txnName(t)}`}>
                        <ChevronRight className="size-5" aria-hidden />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Phones: stacked rows */}
      <ul className="divide-y divide-[#eeeeee] md:hidden">
        {rows.map((t) => {
          const kind = txnKind(t);
          return (
            <li key={t.id}>
              <button type="button" onClick={() => onOpen(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50">
                <KindIcon kind={kind} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ink">{txnName(t)}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#5f5f5f]">
                    <span>{tableDateTime(t.createdAt)}</span>
                    <StatusBadge status={t.status} />
                  </span>
                </span>
                <span className={cn("text-[15px] whitespace-nowrap", AMOUNT_COLOR[kind])}>{amountLabel(t)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ───────────── Footer: count + pagination ───────────── */

export function TableFooter({ shown, total, page, pages, onPage, noun = "activity entries" }: { shown: number; total: number; page: number; pages: number; onPage?: (p: number) => void; noun?: string }) {
  if (!total) return null;
  return (
    <div className="flex flex-col gap-3 px-4 pt-4 pb-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-base text-[#5f5f5f]">
        Showing {shown} of {total.toLocaleString("en-US")} {noun}
      </p>
      {onPage && pages > 1 && <Pagination page={page} pages={pages} onPage={onPage} />}
    </div>
  );
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  return (
    <nav aria-label="Pagination" className="flex items-center gap-1 sm:gap-2">
      <button
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className="grid size-9 place-items-center rounded-full text-ink hover:bg-gray-100 disabled:text-[#c2c2c2] disabled:hover:bg-transparent pop"
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      {pageList(page, pages).map((p, i) =>
        p === "…" ? (
          <span key={`gap${i}`} aria-hidden className="w-6 text-center text-[#414141]">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={`Page ${p}`}
            className={cn("pop grid size-9 place-items-center rounded-full text-[15px] sm:size-10", p === page ? "bg-black text-white" : "text-ink hover:bg-gray-100")}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={page >= pages}
        aria-label="Next page"
        className="grid size-9 place-items-center rounded-full bg-[#f2f2f2] text-ink hover:bg-gray-200 disabled:bg-transparent disabled:text-[#c2c2c2] sm:size-10 pop"
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </nav>
  );
}
