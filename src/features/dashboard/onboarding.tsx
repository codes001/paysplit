"use client";

import { ArrowRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { openSetup } from "@/features/setup/setup-launcher";

type Props = { percent: number; kycDone: boolean; setupDone: boolean };

/** "Complete Onboarding" banner (empty dashboard) with the checklist popover. */
export function OnboardingBanner({ percent, kycDone, setupDone }: Props) {
  const message = kycDone
    ? "Add your salary source and set your first rule to start splitting"
    : "Verify your account to unlock splitting and get a dedicated account number";
  return (
    <section aria-labelledby="onboarding-title" className="border-b border-[#e9eaeb] bg-white">
      <div className="mx-auto max-w-[1440px] px-4 py-5 md:px-9 md:py-6">
        <div className="flex flex-col gap-4 rounded-[16px] border border-[#b9e1fc] bg-[#fcfeff] p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-[19px]">
          <div className="flex items-start gap-4 sm:flex-1 sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dashboard/onboarding-doc.png" alt="" width={43} height={54} className="shrink-0" />
            <div>
              <h2 id="onboarding-title" className="text-lg font-semibold text-brand-700">
                Complete Onboarding
              </h2>
              <p className="mt-0.5 text-[15px] text-ink sm:text-base">{message}</p>
            </div>
          </div>
          <Popover.Root>
            <Popover.Trigger asChild>
              <Button size="lg" className="h-[60px] gap-2 px-6 text-base font-normal">
                Complete Onboarding <ArrowRight className="size-5" aria-hidden />
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={10}
                collisionPadding={12}
                className="z-50 w-[min(420px,calc(100vw-24px))] focus:outline-none"
              >
                <OnboardingChecklist percent={percent} kycDone={kycDone} setupDone={setupDone} />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
    </section>
  );
}

/** "Complete your account setup" card (design: setup-modal-reminder). */
export function OnboardingChecklist({ percent, kycDone, setupDone }: Props) {
  const steps = [
    { title: "Signup Account", text: "Create your Paysplit account", done: true },
    { title: "Complete KYC", text: "Verify using a government-issued ID", done: kycDone, href: "/kyc" },
    { title: "Setup Checklist", text: "Add salary source and set your first rule.", done: setupDone, onStart: openSetup, locked: !kycDone },
  ];
  return (
    <div className="rounded-[24px] border border-[#e9e9e9] bg-[#f8f8f8] p-2 shadow-[var(--shadow-xl)]">
      <h2 className="px-5 pt-4 pb-3 text-lg text-ink">Complete Onboarding</h2>
      <div className="rounded-[20px] border border-[#e9e9e9] bg-white">
        <div className="flex items-center gap-4 border-b border-[#e9e9e9] p-5">
          <div className="flex-1">
            <p className="text-2xl leading-tight font-semibold text-black">Complete your account setup</p>
            <p className="mt-3 text-[13px] leading-5 text-black">
              Verify your account to upgrade to a Tier 2. Unlock splitting and get a dedicated account number
            </p>
          </div>
          <Donut percent={percent} />
        </div>
        <ol className="flex flex-col gap-3 p-5">
          {steps.map((s) => (
            <li key={s.title} className="flex items-center gap-3 rounded-[20px] border border-[#e4e4e4] p-4">
              <div className="flex-1">
                <p className="text-lg text-[#171918]">{s.title}</p>
                <p className="text-[15px] text-[#5f5f5f]">{s.text}</p>
              </div>
              {s.done ? (
                <span className="flex items-center gap-1.5 rounded-full bg-[#f0f0f2] px-3 py-1.5 text-[15px] text-gray-600">
                  <CircleCheck className="size-5 fill-[#0f9523] text-white" aria-hidden /> Done
                </span>
              ) : s.href ? (
                <Button asChild size="sm" className="h-9 px-3.5 text-[15px] font-normal">
                  <Link href={s.href}>
                    Start<span className="sr-only"> {s.title}</span>
                  </Link>
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="h-9 px-3.5 text-[15px] font-normal"
                  onClick={s.onStart}
                  disabled={s.locked}
                  title={s.locked ? "Complete KYC first" : undefined}
                >
                  Start<span className="sr-only"> {s.title}</span>
                </Button>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Donut({ percent }: { percent: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[118px] shrink-0" role="img" aria-label={`${percent}% complete`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#ebf6fe" strokeWidth="24" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#33a7f5" strokeWidth="24" strokeDasharray={`${(percent / 100) * c} ${c}`} />
      </svg>
      <span aria-hidden className="absolute inset-0 grid place-items-center text-xl text-black">
        {percent}%
      </span>
    </div>
  );
}
