"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FancyModal, ModalForm } from "@/components/ui/fancy-modal";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import { formatNaira, koboToInput, parseNairaInput } from "@/lib/money";
import { MONEY_KEYS } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { formatNairaTyping } from "@/features/setup/setup-state";
import { NairaInput } from "@/features/setup/wizard-ui";

/** "Move" on wallet detail: send money from the wallet back to the salary account (not in Figma; same modal style). */
export function MoveModal({ open, onOpenChange, walletId, walletName, balance }: { open: boolean; onOpenChange: (o: boolean) => void; walletId: string; walletName: string; balance: number }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const kobo = parseNairaInput(amount);
  const error = !touched ? undefined : !amount ? "Enter an amount" : !kobo ? "Enter a valid amount" : kobo > balance ? `You can move up to ${formatNaira(balance)}` : undefined;

  const m = useSafeMutation((k: number, key) => api.wallets.moveToSalary(walletId, k, key), {
    onSuccess: (_, k) => {
      for (const key of MONEY_KEYS) qc.invalidateQueries({ queryKey: key });
      toast.success(`${formatNaira(k)} moved to your salary account`);
      setAmount("");
      setTouched(false);
      onOpenChange(false);
    },
  });
  const apiErr = m.error instanceof ApiError && (m.error.code === "INSUFFICIENT_BALANCE" || m.error.fieldErrors.amount) ? (m.error.fieldErrors.amount ?? m.error.message) : undefined;

  return (
    <FancyModal open={open} onOpenChange={onOpenChange} title="Move to Salary Account" description={`From ${walletName}`} className="max-w-[560px]">
      <ModalForm
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!kobo || kobo > balance) return;
          m.mutate(kobo);
        }}
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" size="lg" className="font-normal" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="lg" className="font-normal" loading={m.isPending} disabled={m.locked || balance <= 0}>
              Move Funds
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <RetryCountdown secondsLeft={m.secondsLeft} />
          {!apiErr && <FormError error={m.error} />}
          <p className="rounded-[12px] bg-[#f9f9f9] px-4 py-3 text-base">
            Available in wallet: <span className="font-semibold">{formatNaira(balance)}</span>
          </p>
          <Field label="Amount to move" error={error ?? apiErr}>
            <NairaInput value={amount} onValueChange={setAmount} placeholder="e.g ₦50,000" />
          </Field>
          {balance > 0 && (
            <button type="button" onClick={() => setAmount(formatNairaTyping(koboToInput(balance)))} className="self-start text-sm text-brand-700 hover:underline">
              Move everything ({formatNaira(balance)})
            </button>
          )}
        </div>
      </ModalForm>
    </FancyModal>
  );
}
