"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Segmented control (Figma "Bank Verification Number (BVN) | National ID (NIN)").
 * Semantically a radio group: arrow keys move between options.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  /** `short` is shown on phones when the full label won't fit */
  options: { value: T; label: string; short?: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex max-w-full flex-wrap gap-1 rounded-[10px] bg-gray-50 p-1", className)}>
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <label
            key={o.value}
            className={cn(
              "cursor-pointer rounded-[8px] px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-700 sm:text-base",
              checked ? "bg-white font-medium text-ink shadow-[var(--shadow-xs)]" : "text-gray-600 hover:text-ink",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
            {o.short ? (
              <>
                <span className="sm:hidden">{o.short}</span>
                <span className="hidden sm:inline">{o.label}</span>
              </>
            ) : (
              o.label
            )}
          </label>
        );
      })}
    </div>
  );
}

/** Selectable card with a radio indicator (Figma "Nigeria Identity / International ID"). */
export function RadioCard({
  name,
  checked,
  onChange,
  title,
  description,
  disabled,
  note,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: ReactNode;
  description: ReactNode;
  disabled?: boolean;
  /** Shown under the description when disabled, explaining why */
  note?: string;
}) {
  return (
    <label
      className={cn(
        "flex flex-1 cursor-pointer items-start justify-between gap-3 rounded-[12px] border bg-white px-3 py-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700",
        checked ? "border-black" : "border-gray-150 hover:border-gray-300",
        disabled && "cursor-not-allowed opacity-60 hover:border-gray-150",
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink sm:text-base">{title}</span>
        <span className="mt-0.5 block text-sm text-gray-600">{description}</span>
        {disabled && note && <span className="mt-1 block text-xs text-gray-600">{note}</span>}
      </span>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border",
          checked ? "border-black" : "border-gray-300",
        )}
      >
        {checked && <span className="size-3 rounded-full bg-black" />}
      </span>
    </label>
  );
}
