import Image from "next/image";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STEPS, stepIndex, type KycView } from "./kyc-state";

/**
 * KYC layout from Figma (kyc-1…4): outer card → left progress panel
 * (illustration + vertical stepper) and right panel (Previous / Skip step bar
 * around a white content card). Stacks on small screens.
 */
export function KycShell({
  view,
  onPrevious,
  children,
}: {
  view: KycView;
  onPrevious?: () => void;
  children: ReactNode;
}) {
  const current = stepIndex(view);
  return (
    <div className="rounded-[30px] border border-gray-100 bg-white p-2.5 sm:p-[15px] xl:-mx-[15px]">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,491fr)_minmax(0,859fr)]">
        {/* Left: progress */}
        <aside
          aria-label="Verification progress"
          className="flex flex-col items-center rounded-[24px] bg-gradient-to-b from-[#eaf6ff] to-[#f9fcff] px-5 py-6 lg:min-h-[706px] lg:px-8 lg:pb-10 lg:pt-[37px]"
        >
          <Image src="/kyc/id-card.png" alt="" width={80} height={105} priority className="hidden h-[105px] w-auto lg:block" />
          <ol className="flex w-full justify-between gap-2 lg:mt-[79px] lg:flex-col lg:items-center lg:justify-start lg:gap-[27px]">
            {STEPS.map((s, i) => {
              const state = i < current ? "done" : i === current ? "current" : "todo";
              return (
                <li
                  key={s.id}
                  aria-current={state === "current" ? "step" : undefined}
                  className="flex flex-1 flex-col items-center gap-2 text-center lg:flex-none"
                >
                  <StepIcon state={state} />
                  <span
                    className={cn(
                      "text-xs leading-tight sm:text-sm lg:text-[20px] lg:leading-6",
                      state === "current" ? "font-medium text-brand-650" : "text-gray-600",
                    )}
                  >
                    {s.label}
                    <span className="sr-only">
                      {state === "done" ? " (completed)" : state === "current" ? " (current step)" : " (not started)"}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-[53px] hidden max-w-[330px] text-center text-base leading-[19px] text-ink lg:block">
            We&apos;ll use this number for verification and messages about your account.
          </p>
        </aside>

        {/* Right: step content */}
        <section className="flex min-w-0 flex-col rounded-[24px] border border-gray-100 bg-[#f9f9f9] p-2">
          <div className="flex h-[54px] items-center justify-between px-3 sm:px-5">
            <button
              type="button"
              onClick={onPrevious}
              disabled={!onPrevious}
              className="flex items-center gap-1.5 rounded-md py-1 text-base text-ink disabled:cursor-not-allowed disabled:text-gray-500"
            >
              <ChevronLeft className="size-5" aria-hidden />
              Previous
            </button>
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 rounded-md py-1 text-base text-brand-650 hover:underline"
              aria-label="Skip step — finish verification later from the dashboard"
            >
              Skip step
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          </div>
          <div className="flex flex-1 flex-col rounded-[20px] border border-gray-100 bg-white px-5 pb-8 pt-8 sm:px-10 lg:min-h-[689px] lg:px-[69px] lg:pb-[69px] lg:pt-[72px]">
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}

function StepIcon({ state }: { state: "done" | "current" | "todo" }) {
  if (state === "todo") {
    return (
      <span className="grid size-6 place-items-center rounded-full border-[1.5px] border-gray-500 text-gray-500" aria-hidden>
        <Check className="size-3.5" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span
      className={cn("grid size-6 place-items-center rounded-full text-white", state === "done" ? "bg-black" : "bg-brand-600")}
      aria-hidden
    >
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}

/** Title + subtitle at the top of each step card. */
export function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8 lg:mb-[49px]">
      <h2 className="text-2xl font-medium leading-tight text-ink lg:text-[28px]">{title}</h2>
      <p className="mt-1.5 text-base text-muted lg:text-lg">{subtitle}</p>
    </div>
  );
}
