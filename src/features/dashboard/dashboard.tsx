"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorState } from "@/components/ui/feedback";
import * as api from "@/lib/api/endpoints";
import { isKycApproved, qk, useMe, useSalaryAccount, useSetupProgress } from "@/lib/queries";
import { parseChecklist } from "@/features/setup/setup-state";
import { CashFlow } from "./cash-flow";
import { RuleDialog } from "@/features/destinations/rule-dialog";
import { WalletFormModal } from "@/features/destinations/wallet-form-modal";
import { normaliseSummary, onboardingState } from "./dashboard-data";
import { Hero } from "./hero";
import { OnboardingBanner } from "./onboarding";
import { SalaryPartition } from "./partition";
import { RecentActivity } from "./recent-activity";
import { StatCards } from "./stat-cards";
import { WalletList } from "./wallet-list";

/** Full-bleed band: spans the viewport even though the page sits in the 1440px app column. */
const BLEED = "relative left-1/2 w-screen -translate-x-1/2";

export function Dashboard() {
  const me = useMe();
  const progress = useSetupProgress();
  const account = useSalaryAccount();
  const summary = useQuery({ queryKey: qk.dashboard, queryFn: api.dashboard.summary, select: normaliseSummary });
  const [createOpen, setCreateOpen] = useState(false);
  const [ruleWallet, setRuleWallet] = useState<string | null>(null);

  const onboarding = me.data?.onboarding;
  const kycDone = isKycApproved(onboarding?.kycStatus as string | undefined) || account.data?.status === "active" || account.data?.status === "pending";
  const checklist = parseChecklist(progress.data);
  const setupDone = onboarding?.setupComplete === true || (checklist.income && checklist.wallet && checklist.beneficiary && checklist.rule);
  const state = onboardingState(progress.data, kycDone, setupDone);
  const showBanner = !me.isPending && !progress.isPending && (!kycDone || !setupDone);

  // Account details on the balance card come from the summary, falling back to the salary account.
  const s = summary.data
    ? {
        ...summary.data,
        accountNumber: summary.data.accountNumber ?? account.data?.accountNumber ?? null,
        accountName: summary.data.accountName ?? account.data?.accountName ?? null,
        balance: summary.data.balance ?? (Number.isFinite(account.data?.balance) ? Math.round(account.data!.balance!) : null),
      }
    : null;
  const name = me.data?.user ? `${me.data.user.firstName} ${me.data.user.lastName}` : null;

  return (
    <div className="-mt-6 bg-[#fbfdff]">
      <div className={BLEED}>
        <Hero
          onCreateWallet={() => setCreateOpen(true)}
          welcomeText={
            showBanner
              ? "Welcome to Paysplit! Your next step is to complete onboarding so your salary can start splitting."
              : "You're all set. Your salary will split automatically on payday."
          }
        />
      </div>

      {showBanner && (
        <div className={BLEED}>
          <OnboardingBanner {...state} />
        </div>
      )}

      <div className="-mx-4 md:-mx-9">
        <StatCards summary={s} loading={summary.isPending} accountName={name} />
      </div>
      {summary.isError && (
        <div className="mb-4">
          <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-[24px] border border-[#eeeeee] bg-white p-2 sm:p-[15px] xl:-mx-[14px] xl:grid-cols-[minmax(0,1fr)_418px] xl:gap-x-[18px] xl:gap-y-[17px] xl:rounded-[32px]">
        <CashFlow />
        <SalaryPartition summary={s} loading={summary.isPending} />
        <RecentActivity />
        <WalletList onCreate={() => setCreateOpen(true)} />
      </div>

      <WalletFormModal open={createOpen} onOpenChange={setCreateOpen} onCreateRule={setRuleWallet} />
      <RuleDialog open={!!ruleWallet} onOpenChange={(o) => !o && setRuleWallet(null)} destination={ruleWallet ? { type: "wallet", id: ruleWallet } : null} />
    </div>
  );
}
