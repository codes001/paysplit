"use client";

import { ChevronRight, RotateCw } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import type { SplitRule } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/money";
import { modifiedDate, ruleValue } from "@/features/ledger/format";

/** Striped goal bar with the glossy knob (design: wallet cards and "Goal Progress Target"). */
export function GoalBar({ percent, target }: { percent: number | null; target: number | null }) {
  const p = percent ?? 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm text-[#414141]">
        <span>Target: {target ? formatNaira(target) : "No target"}</span>
        {target ? <span className="font-semibold text-black">{p}%</span> : null}
      </div>
      <div
        role="progressbar"
        aria-label="Goal progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={target ? p : undefined}
        aria-valuetext={target ? `${p}% of ${formatNaira(target)}` : "No target set"}
        className="relative mt-2 h-[26px] rounded-full bg-[#efefef]"
      >
        {target ? (
          <>
            <span
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                width: `max(${p}%, 26px)`,
                background: "repeating-linear-gradient(135deg, #141414 0 6px, #3a3a3a 6px 9px)",
              }}
            />
            <span
              aria-hidden
              className="absolute top-1/2 size-[38px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#d4d4d4] shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
              style={{ left: `clamp(19px, ${p}%, calc(100% - 19px))`, background: "radial-gradient(circle at 60% 40%, #ffffff 0%, #d8d8d8 45%, #7a7a7a 100%)" }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Blue gradient stat card (same as the dashboard's). */
export function StatCard({ title, value, sub, href, loading, children }: { title: string; value?: string; sub?: string; href?: string; loading?: boolean; children?: ReactNode }) {
  const body = (
    <>
      <span className="flex items-center justify-between text-lg text-ink">
        {title}
        {href && <ChevronRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden />}
      </span>
      {children ?? (
        <>
          {loading ? <Skeleton className="mt-8 h-10 w-44" /> : <span className="mt-8 truncate text-[34px] leading-10 font-semibold text-[#171918]">{value}</span>}
          {sub && <span className="mt-3 text-base text-[#414141]">{sub}</span>}
        </>
      )}
    </>
  );
  const cls = "group flex min-h-[156px] flex-col rounded-[24px] bg-gradient-to-b from-[#ebf7ff] to-[#fafcff] p-5 sm:px-7 sm:py-6";
  return href ? (
    <Link href={href} className={cn(cls, "transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** "Reconfigure Rule" outline button. */
export function ReconfigureButton({ onClick, className, label = "Reconfigure Rule" }: { onClick: () => void; className?: string; label?: string }) {
  return (
    <Button type="button" variant="secondary" size="lg" onClick={onClick} className={cn("h-12 gap-2 border-brand-500 font-normal text-brand-700 hover:bg-brand-50", className)}>
      <RotateCw className="size-5 -scale-x-100" aria-hidden /> {label}
    </Button>
  );
}

/** Linked-rule card body: method/value, last modified, reconfigure (or create when there's none). */
export function LinkedRule({ rule, loading, onEdit, onCreate, layout = "row" }: { rule: SplitRule | null; loading?: boolean; onEdit: () => void; onCreate: () => void; layout?: "row" | "stack" }) {
  if (loading) return <Skeleton className="h-24 w-full rounded-[20px]" />;
  if (!rule)
    return (
      <div className={cn("flex gap-4 rounded-[20px] border border-[#e9e9e9] bg-white p-5 sm:p-6", layout === "row" ? "flex-col sm:flex-row sm:items-center sm:justify-between" : "flex-col")}>
        <div>
          <p className="text-base text-[#414141]">No rule linked yet</p>
          <p className="mt-1 text-sm text-muted">Add a split rule so part of each salary lands here automatically.</p>
        </div>
        <ReconfigureButton onClick={onCreate} label="Create Rule" className={layout === "stack" ? "w-full" : undefined} />
      </div>
    );
  return (
    <div className={cn("flex gap-4 rounded-[20px] border border-[#e9e9e9] bg-white p-5 sm:p-6", layout === "row" ? "flex-col sm:flex-row sm:items-center sm:justify-between" : "flex-col")}>
      <div>
        <p className="text-base text-[#414141]">Allocation Method{layout === "row" ? "/" : " & "}Value</p>
        <p className="mt-2 text-[26px] leading-8 font-semibold text-black">
          {ruleValue(rule)}
          {rule.status === "paused" && <span className="ml-3 rounded-full bg-gray-100 px-2.5 py-0.5 align-middle text-sm font-normal text-gray-600">Paused</span>}
        </p>
      </div>
      {layout === "row" ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-7">
          <span className="text-base text-[#7c7c7c]">Last Modified: {modifiedDate(rule.updatedAt ?? rule.createdAt)}</span>
          <ReconfigureButton onClick={onEdit} />
        </div>
      ) : (
        <>
          <ReconfigureButton onClick={onEdit} className="w-full" />
          <span className="text-base text-[#7c7c7c]">Last Modified: {modifiedDate(rule.updatedAt ?? rule.createdAt)}</span>
        </>
      )}
    </div>
  );
}
