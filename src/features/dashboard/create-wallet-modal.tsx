"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type { AccentColor } from "@/lib/api/types";
import { parseNairaInput } from "@/lib/money";
import { qk, useCategories } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { AccentSelect, CategorySelect } from "@/features/setup/setup-steps";
import { NairaInput } from "@/features/setup/wizard-ui";

/** "Create Wallet" from the dashboard hero / empty wallet list. Same fields as setup step 2. */
export function CreateWalletModal({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const categories = useCategories().data ?? [];
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accent, setAccent] = useState<AccentColor>("green");
  const [target, setTarget] = useState("");
  const [noTarget, setNoTarget] = useState(false);
  const [touched, setTouched] = useState(false);
  const category = categoryId || categories[0]?.id || "";
  const targetKobo = parseNairaInput(target);

  const reset = () => {
    setName("");
    setTarget("");
    setNoTarget(false);
    setTouched(false);
  };
  const m = useSafeMutation(
    (b: { name: string; categoryId: string; accentColor: AccentColor; targetAmount: number | null }, key) => api.wallets.create(b, key),
    {
      onSuccess: () => {
        for (const k of [qk.wallets, ["dashboard"], qk.setupProgress]) qc.invalidateQueries({ queryKey: k });
        toast.success("Wallet created");
        reset();
        onOpenChange(false);
      },
    },
  );
  const err = m.error;
  const nameErr = touched && !name.trim() ? "Give this wallet a name" : err instanceof ApiError && (err.code === "WALLET_NAME_TAKEN" || err.fieldErrors.name) ? err.fieldErrors.name ?? err.message : undefined;
  const targetErr = touched && !noTarget && target && !targetKobo ? "Enter a valid amount" : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || targetErr || !category) return;
    m.mutate({ name: name.trim(), categoryId: category, accentColor: accent, targetAmount: noTarget || !targetKobo ? null : targetKobo });
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Create Wallet" description="Set aside part of your salary for a goal." align="start" className="max-w-[560px]">
      <form noValidate onSubmit={submit} className="flex flex-col gap-5 px-6 pb-6">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!nameErr && <FormError error={err} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Wallet Name" required error={nameErr}>
            <Input fieldSize="lg" value={name} maxLength={60} placeholder="e.g Children school fees" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Select Category">
            <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
          </Field>
          <div className="flex flex-col gap-3">
            <Field label="Budget Target Amount (₦)" error={targetErr}>
              <NairaInput value={noTarget ? "" : target} onValueChange={setTarget} disabled={noTarget} placeholder="e.g ₦1,500,000" />
            </Field>
            <Checkbox label="No Targeted Amount" checked={noTarget} onChange={(e) => setNoTarget(e.target.checked)} />
          </div>
          <Field label="Accent Color">
            <AccentSelect value={accent} onChange={setAccent} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button type="button" variant="secondary" size="lg" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" loading={m.isPending} disabled={m.locked}>
            Create Wallet
          </Button>
        </div>
      </form>
    </Modal>
  );
}
