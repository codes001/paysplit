"use client";

import { useQuery } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { Component, useEffect, useState, type ReactNode } from "react";
import { BrandLoader } from "@/components/brand/brand-loader";
import { ErrorState } from "@/components/ui/feedback";
import * as api from "@/lib/api/endpoints";
import type { Income } from "@/lib/api/types";
import { qk, useSetupProgress } from "@/lib/queries";
import { IncomeStep, RecipientStep, RuleStep, WalletStep } from "./setup-steps";
import { firstOpenStep, parseChecklist } from "./setup-state";
import { Stepper } from "./wizard-ui";

/**
 * "Configure your Salary Partitions" (Figma setup-1…4): a 4-step modal over the
 * dashboard. Each step saves to the API as you go, so closing half-way loses
 * nothing; reopening resumes at the first step `setupChecklist` says is open.
 */
export function SetupWizard({ open, onClose, onComplete }: { open: boolean; onClose: () => void; onComplete: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-setup-step]:not([hidden]) :is(input:not([disabled]), select)");
            if (first) {
              e.preventDefault();
              first.focus();
            }
          }}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[678px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-xl)] focus:outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          {open && (
            <WizardBoundary>
              <Wizard onClose={onClose} onComplete={onComplete} />
            </WizardBoundary>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Wizard({ onClose, onComplete }: { onClose: () => void; onComplete: () => void }) {
  const progress = useSetupProgress();
  const income = useQuery({ queryKey: qk.income, queryFn: api.setup.getIncome });

  if (progress.isPending || income.isPending) {
    return (
      <>
        <Dialog.Title className="sr-only">Configure your Salary Partitions</Dialog.Title>
        <Dialog.Description className="sr-only">Loading your setup progress</Dialog.Description>
        <div className="grid min-h-[420px] place-items-center">
          <BrandLoader label="Loading your setup" className="min-h-0" />
        </div>
      </>
    );
  }
  if (progress.isError || income.isError) {
    return (
      <>
        <Dialog.Title className="sr-only">Configure your Salary Partitions</Dialog.Title>
        <Dialog.Description className="sr-only">Your setup progress could not be loaded</Dialog.Description>
        <ErrorState
          error={progress.error ?? income.error}
          onRetry={() => {
            progress.refetch();
            income.refetch();
          }}
        />
      </>
    );
  }
  return <Steps done={parseChecklist(progress.data)} income={normaliseIncome(income.data)} onClose={onClose} onComplete={onComplete} />;
}

function Steps({
  done,
  income: savedIncome,
  onClose,
  onComplete,
}: {
  done: ReturnType<typeof parseChecklist>;
  income: Income | null;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [step, setStep] = useState(() => firstOpenStep(done));
  const [income, setIncome] = useState<Income | null>(savedIncome);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(null);

  // Steps mount when first reached (so later steps' data loads only when needed), then stay mounted.
  const [reached, setReached] = useState(() => firstOpenStep(done));
  const go = (i: number) => {
    setReached((r) => Math.max(r, i));
    setStep(i);
  };
  // On open and after each move, focus the step's first field (keyboard + screen readers).
  useEffect(() => {
    const pane = document.querySelectorAll<HTMLElement>("[data-setup-step]")[step];
    pane?.querySelector<HTMLElement>(".overflow-y-auto")?.scrollTo({ top: 0 });
    pane?.querySelector<HTMLElement>("input:not([disabled]), select")?.focus();
  }, [step]);

  const header = (
    <div className="bg-[url(/setup/header-bg.webp)] bg-[length:100%_auto] bg-top bg-no-repeat px-4 pt-8 sm:px-6 sm:pt-[46px]">
      <Dialog.Title className="text-center font-display text-xl leading-8 font-semibold text-[#101828] sm:text-2xl">
        Configure your Salary Partitions
      </Dialog.Title>
      <Dialog.Description className="mt-1 text-center font-display text-sm text-muted">
        Complete 4 steps to activate automated payroll distribution.
      </Dialog.Description>
      <div className="mt-[18px]">
        <Stepper current={step} />
      </div>
    </div>
  );

  // Reached steps stay mounted (only the current one is shown) so going back keeps what was typed.
  return (
    <>
      <Pane active={step === 0}>
        <IncomeStep
          header={step === 0 ? header : null}
          initial={income}
          onSkip={onClose}
          onDone={(saved) => {
            setIncome(saved);
            go(1);
          }}
        />
      </Pane>
      <Pane active={step === 1} mounted={reached >= 1}>
        <WalletStep
          header={step === 1 ? header : null}
          doneBefore={done.wallet}
          onBack={() => go(0)}
          onDone={(id) => {
            if (id) setWalletId(id);
            go(2);
          }}
        />
      </Pane>
      <Pane active={step === 2} mounted={reached >= 2}>
        <RecipientStep
          header={step === 2 ? header : null}
          doneBefore={done.beneficiary}
          onBack={() => go(1)}
          onDone={(id) => {
            if (id) setBeneficiaryId(id);
            go(3);
          }}
        />
      </Pane>
      <Pane active={step === 3} mounted={reached >= 3}>
        <RuleStep header={step === 3 ? header : null} walletId={walletId} beneficiaryId={beneficiaryId} salaryKobo={income?.monthlyAmount ?? null} onDone={onComplete} />
      </Pane>
    </>
  );
}

function Pane({ active, mounted = true, children }: { active: boolean; mounted?: boolean; children: React.ReactNode }) {
  if (!mounted) return <div data-setup-step hidden />;
  return (
    <div data-setup-step hidden={!active} className={active ? "flex min-h-0 flex-1 flex-col" : undefined}>
      {children}
    </div>
  );
}

/** The income response shape is undocumented: accept numeric strings, drop anything unusable. */
function normaliseIncome(raw: unknown): Income | null {
  const o = (raw && typeof raw === "object" && "income" in raw ? (raw as { income: unknown }).income : raw) as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return null;
  const monthlyAmount = Number(o.monthlyAmount);
  const paydayDay = Number(o.paydayDay);
  if (!Number.isSafeInteger(monthlyAmount) || monthlyAmount <= 0 || !Number.isInteger(paydayDay) || paydayDay < 1 || paydayDay > 31) return null;
  return { employerName: String(o.employerName ?? ""), monthlyAmount, paydayDay };
}

/** A render error inside the modal shows a retryable error instead of breaking the dashboard. */
class WizardBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  componentDidCatch(error: unknown) {
    console.error("[setup] modal crashed", error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <>
        <Dialog.Title className="sr-only">Configure your Salary Partitions</Dialog.Title>
        <Dialog.Description className="sr-only">Something went wrong</Dialog.Description>
        <ErrorState error={this.state.error} title="Setup couldn't open" onRetry={() => this.setState({ error: null })} />
      </>
    );
  }
}
