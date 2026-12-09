"use client";

import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FancyModal } from "@/components/ui/fancy-modal";
import * as api from "@/lib/api/endpoints";
import type { DestinationType, SplitRule } from "@/lib/api/types";
import { qk } from "@/lib/queries";
import { RuleStep } from "@/features/setup/setup-steps";

/**
 * "Create Rule" (from the wallet / beneficiary modals) and "Reconfigure Rule"
 * (linked-rule card). Same form as setup step 4, so the same checks apply.
 */
export function RuleDialog({
  open,
  onOpenChange,
  rule,
  destination,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  rule?: SplitRule | null;
  destination?: { type: DestinationType; id: string } | null;
}) {
  const income = useQuery({ queryKey: qk.income, queryFn: api.setup.getIncome, enabled: open });
  const salary = Number.isSafeInteger(income.data?.monthlyAmount) ? income.data!.monthlyAmount : null;
  return (
    <FancyModal
      open={open}
      onOpenChange={onOpenChange}
      title={rule ? "Reconfigure Split Rule" : "Create Split Rule"}
      description={rule ? "Change how this rule splits your salary." : "Configure automatic distribution of incoming funds according to your rules."}
    >
      {open && (
        <RuleStep
          key={rule?.id ?? destination?.id ?? "new"}
          header={null}
          title=""
          rule={rule}
          initialType={destination?.type}
          walletId={destination?.type === "wallet" ? destination.id : null}
          beneficiaryId={destination?.type === "beneficiary" ? destination.id : null}
          salaryKobo={salary}
          submitLabel={rule ? "Save Changes" : "Activate Split Rule"}
          onDone={() => {
            toast.success(rule ? "Rule updated" : "Split rule created");
            onOpenChange(false);
          }}
        />
      )}
    </FancyModal>
  );
}
