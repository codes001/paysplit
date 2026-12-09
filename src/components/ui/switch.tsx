"use client";

import { Switch as S } from "radix-ui";
import { cn } from "@/lib/cn";

/** On/off toggle (design: notification rows). Radix Switch, so it's a real `role="switch"`. */
export function Switch({ checked, onCheckedChange, label, disabled, className }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <S.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-60",
        checked ? "border-brand-500 bg-brand-500" : "border-[#e4e4e4] bg-[#f4f4f4]",
        className,
      )}
    >
      <S.Thumb className="block size-[26px] translate-x-[2px] rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.2)] transition-transform data-[state=checked]:translate-x-[28px]" />
    </S.Root>
  );
}
