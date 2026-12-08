"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

/**
 * 6-box code input (Figma "Segmented code field"). Each box is a real input
 * with its own label; supports paste of the whole code, arrows and backspace,
 * and `autocomplete="one-time-code"` for SMS/email autofill.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join("").slice(0, length));
  };
  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i]) {
      e.preventDefault();
      setAt(i - 1, "");
      focus(i - 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focus(pasted.length);
  };

  return (
    <div role="group" aria-label="Verification code" aria-describedby={describedBy} className="flex justify-center gap-2 sm:gap-2.5">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          // No maxLength: OS autofill drops the whole code into the first box,
          // and onChange spreads it across the boxes.
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          onPaste={onPaste}
          onKeyDown={(e) => onKey(i, e)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (v.length > 1) {
              onChange((digits.slice(0, i).join("") + v).slice(0, length));
              focus(i + v.length);
              return;
            }
            setAt(i, v);
            if (v) focus(i + 1);
          }}
          className={cn(
            "h-[60px] w-full max-w-[60px] rounded-[10px] border border-[#dde3e8] bg-white text-center text-2xl font-medium text-[#102d40] focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100",
            invalid && "border-danger",
          )}
        />
      ))}
    </div>
  );
}
