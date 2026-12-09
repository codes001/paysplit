"use client";

import { forwardRef, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { BriefcaseIcon, DocumentIcon, MoneyBagIcon, RulesIcon } from "./setup-icons";
import { formatNairaTyping, SETUP_STEPS } from "./setup-state";

const STEP_ICONS = [BriefcaseIcon, MoneyBagIcon, DocumentIcon, RulesIcon];

/**
 * Stepper (Figma setup-1…4): finished and current steps get a blue tile; the
 * line is filled up to the current step and runs half-way to the next, ending
 * in a dot.
 */
export function Stepper({ current }: { current: number }) {
  return (
    <ol
      aria-label="Setup progress"
      className="mx-auto grid w-full max-w-[496px] grid-cols-4 [--tile:40px] sm:[--tile:48px]"
    >
      {SETUP_STEPS.map((step, i) => {
        const Icon = STEP_ICONS[i];
        const reached = i <= current;
        const last = i === SETUP_STEPS.length - 1;
        return (
          <li
            key={step.key}
            aria-current={i === current ? "step" : undefined}
            className="relative flex flex-col items-center text-center"
          >
            {!last && (
              <span
                aria-hidden
                className="absolute top-[calc(var(--tile)/2-1px)] left-[calc(50%+var(--tile)/2)] h-0.5 w-[calc(100%-var(--tile))] bg-[#e9e9e9]"
              >
                {i < current && <span className="absolute inset-0 bg-brand-500" />}
                {i === current && (
                  <>
                    <span className="absolute inset-y-0 left-0 w-1/2 bg-brand-500" />
                    <span className="absolute top-1/2 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500" />
                  </>
                )}
              </span>
            )}
            <span
              className={cn(
                "relative grid size-(--tile) place-items-center rounded-[12px] border transition-colors",
                reached ? "border-transparent bg-[#d2edff] text-brand-500" : "border-[#c8c8c8] bg-white text-[#c2c2c2]",
              )}
            >
              <Icon className="size-5 sm:size-6" />
            </span>
            <span className="mt-1.5 text-[13px] leading-5 text-black sm:text-base sm:leading-6">{step.title}</span>
            <span className={cn("text-[11px] leading-4 sm:text-xs", reached ? "text-black" : "text-[#525252]")}>
              {step.subtitle}
              <span className="sr-only">{i < current ? " (done)" : i === current ? " (current step)" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * One step of the modal: the shared header (title + stepper) and the step's
 * fields scroll together; the footer buttons stay pinned at the bottom.
 */
export function StepFrame({
  header,
  title,
  onSubmit,
  footer,
  children,
}: {
  header: ReactNode;
  title: string;
  onSubmit: (e: FormEvent) => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {header}
        <div className="px-4 pt-5 pb-6 sm:px-6">
          {title && <h3 className="mb-5 text-lg leading-7 font-medium text-[#101828]">{title}</h3>}
          {children}
        </div>
      </div>
      <footer className="border-t border-[#e4e7ec] px-4 py-4 sm:p-6">{footer}</footer>
    </form>
  );
}

/** Two equal buttons (Skip / Go Back + Next), as in setup-1…3. */
export function FooterButtons({
  secondary,
  onSecondary,
  primary,
  loading,
  disabled,
}: {
  secondary: string;
  onSecondary: () => void;
  primary: string;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button type="button" variant="secondary" size="lg" className="text-[15px] sm:text-base" onClick={onSecondary}>
        {secondary}
      </Button>
      <Button type="submit" size="lg" className="text-[15px] sm:text-base" loading={loading} disabled={disabled}>
        {primary}
      </Button>
    </div>
  );
}

/** Two fields side by side from `sm` up, stacked on phones. */
export function Row({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>;
}

const control =
  "h-[60px] w-full rounded-[12px] border border-field bg-white px-3.5 text-base text-ink shadow-[var(--shadow-xs)] placeholder:text-placeholder transition-colors focus:border-brand-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-danger";

/** Naira amount input: formats as you type ("₦850,000"); the parent parses it to kobo. */
export const NairaInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & { value: string; onValueChange: (v: string) => void }
>(({ value, onValueChange, className, ...props }, ref) => (
  <input
    ref={ref}
    type="text"
    inputMode="decimal"
    autoComplete="off"
    value={value}
    onChange={(e) => onValueChange(formatNairaTyping(e.target.value))}
    className={cn(control, className)}
    {...props}
  />
));
NairaInput.displayName = "NairaInput";
