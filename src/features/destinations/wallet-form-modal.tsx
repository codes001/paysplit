"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FancyModal, ModalForm } from "@/components/ui/fancy-modal";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type { AccentColor, Wallet } from "@/lib/api/types";
import { koboToInput, parseNairaInput } from "@/lib/money";
import { qk, useCategories } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { AccentSelect, CategorySelect } from "@/features/setup/setup-steps";
import { idFrom, formatNairaTyping } from "@/features/setup/setup-state";
import { NairaInput } from "@/features/setup/wizard-ui";

type Body = { name: string; categoryId: string; accentColor: AccentColor; targetAmount: number | null };

/**
 * "Create New Wallet" (design) — Save, or Create Rule to go straight on to a
 * split rule for it. With `wallet`, the same form edits that wallet.
 */
export function WalletFormModal({
  open,
  onOpenChange,
  wallet,
  onCreateRule,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  wallet?: Wallet | null;
  onCreateRule?: (walletId: string) => void;
}) {
  return (
    <FancyModal open={open} onOpenChange={onOpenChange} title={wallet ? "Edit Wallet" : "Create New Wallet"}>
      {open && <WalletForm key={wallet?.id ?? "new"} wallet={wallet} onClose={() => onOpenChange(false)} onCreateRule={onCreateRule} />}
    </FancyModal>
  );
}

function WalletForm({ wallet, onClose, onCreateRule }: { wallet?: Wallet | null; onClose: () => void; onCreateRule?: (id: string) => void }) {
  const qc = useQueryClient();
  const categories = useCategories().data ?? [];
  const [name, setName] = useState(wallet?.name ?? "");
  const [categoryId, setCategoryId] = useState(wallet?.categoryId ?? "");
  const [accent, setAccent] = useState<AccentColor>(wallet?.accentColor ?? "green");
  const hasTarget = Number.isSafeInteger(wallet?.targetAmount) && (wallet?.targetAmount ?? 0) > 0;
  const [target, setTarget] = useState(hasTarget ? formatNairaTyping(koboToInput(wallet!.targetAmount!)) : "");
  const [noTarget, setNoTarget] = useState(!!wallet && !hasTarget);
  const [touched, setTouched] = useState(false);
  const [then, setThen] = useState<"save" | "rule">("save");
  const category = categoryId || categories[0]?.id || "";
  const targetKobo = parseNairaInput(target);

  const m = useSafeMutation(({ b }: { b: Body; mode: "save" | "rule" }, key) => (wallet ? api.wallets.update(wallet.id, b, key) : api.wallets.create(b, key)), {
    onSuccess: (res, { mode }) => {
      for (const k of [qk.wallets, ["dashboard"], qk.setupProgress, ["transactions"]]) qc.invalidateQueries({ queryKey: k });
      const id = wallet?.id ?? idFrom(res, "wallet");
      toast.success(wallet ? "Wallet updated" : "Wallet created");
      onClose();
      if (mode === "rule" && id) onCreateRule?.(id);
    },
  });
  const err = m.error;
  const nameErr =
    touched && !name.trim()
      ? "Give this wallet a name"
      : err instanceof ApiError && (err.code === "WALLET_NAME_TAKEN" || err.fieldErrors.name)
        ? (err.fieldErrors.name ?? err.message)
        : undefined;
  const catErr = err instanceof ApiError && (err.code === "INVALID_CATEGORY" || err.fieldErrors.categoryId) ? (err.fieldErrors.categoryId ?? err.message) : undefined;
  const targetErr = (touched && !noTarget && target && !targetKobo ? "Enter a valid amount" : undefined) ?? (err instanceof ApiError ? err.fieldErrors.targetAmount : undefined);

  const submit = (mode: "save" | "rule") => (e?: FormEvent) => {
    e?.preventDefault();
    setThen(mode);
    setTouched(true);
    if (!name.trim() || targetErr || !category) return;
    m.mutate({ b: { name: name.trim(), categoryId: category, accentColor: accent, targetAmount: noTarget || !targetKobo ? null : targetKobo }, mode });
  };

  return (
    <ModalForm
      onSubmit={submit(wallet ? "save" : "rule")}
      footer={
        <div className="grid grid-cols-2 gap-3">
          {wallet ? (
            <>
              <Button type="button" variant="secondary" size="lg" className="font-normal" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" size="lg" className="font-normal" loading={m.isPending} disabled={m.locked}>
                Save Changes
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" size="lg" className="font-normal" loading={m.isPending && then === "save"} disabled={m.locked || m.isPending} onClick={() => submit("save")()}>
                Save
              </Button>
              <Button type="submit" size="lg" className="font-normal" loading={m.isPending && then === "rule"} disabled={m.locked || m.isPending}>
                Create Rule
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!nameErr && !catErr && <FormError error={err} />}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Wallet Name" required error={nameErr}>
            <Input fieldSize="lg" value={name} maxLength={60} placeholder="e.g Children school fees" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Select Category" error={catErr}>
            <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
          </Field>
          <div className="flex flex-col gap-3">
            <Field label="Budget Target Amount (₦)" error={targetErr}>
              <NairaInput value={noTarget ? "" : target} onValueChange={setTarget} disabled={noTarget} placeholder="e.g ₦1,500,000" />
            </Field>
            <Checkbox
              label="No Targeted Amount"
              checked={noTarget}
              onChange={(e) => {
                setNoTarget(e.target.checked);
                if (e.target.checked) setTarget("");
              }}
            />
          </div>
          <Field label="Accent Color">
            <AccentSelect value={accent} onChange={setAccent} />
          </Field>
        </div>
      </div>
    </ModalForm>
  );
}
