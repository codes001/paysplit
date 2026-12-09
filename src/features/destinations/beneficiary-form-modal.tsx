"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SegmentedControl } from "@/components/ui/choice";
import { Button } from "@/components/ui/button";
import { FancyModal, ModalForm } from "@/components/ui/fancy-modal";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type { ActiveStatus, Beneficiary } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { qk, useBanks, useCategories } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { CategorySelect } from "@/features/setup/setup-steps";
import { idFrom, NUBAN } from "@/features/setup/setup-state";

const INVALIDATE = [["beneficiaries"], ["dashboard"], ["split-rules"], qk.setupProgress, ["transactions"]];

/**
 * "Add Recipient/Beneficiary" (design) — Save, or Create Rule to go straight
 * on to a rule. With `beneficiary`, edits what the API allows: category,
 * narration and active/paused (bank and account can't change).
 */
export function BeneficiaryFormModal({
  open,
  onOpenChange,
  beneficiary,
  onCreateRule,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  beneficiary?: Beneficiary | null;
  onCreateRule?: (beneficiaryId: string) => void;
}) {
  return (
    <FancyModal open={open} onOpenChange={onOpenChange} title={beneficiary ? "Edit Recipient/Beneficiary" : "Add Recipient/Beneficiary"}>
      {open &&
        (beneficiary ? (
          <EditForm key={beneficiary.id} b={beneficiary} onClose={() => onOpenChange(false)} />
        ) : (
          <AddForm onClose={() => onOpenChange(false)} onCreateRule={onCreateRule} />
        ))}
    </FancyModal>
  );
}

type AddBody = { bankCode: string; accountNumber: string; categoryId: string; narration?: string };

function AddForm({ onClose, onCreateRule }: { onClose: () => void; onCreateRule?: (id: string) => void }) {
  const qc = useQueryClient();
  const banks = useBanks();
  const categories = useCategories().data ?? [];
  const [bankCode, setBankCode] = useState("");
  const [account, setAccount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [narration, setNarration] = useState("");
  const [touched, setTouched] = useState(false);
  const category = categoryId || categories[0]?.id || "";
  const ready = !!bankCode && NUBAN.test(account);

  // Look the name up as soon as the 10th digit is in (the API caches it for 30 minutes).
  const resolve = useQuery({
    queryKey: ["account-lookup", bankCode, account],
    queryFn: () => api.beneficiaries.resolve({ bankCode, accountNumber: account }),
    enabled: ready,
    retry: false,
    staleTime: 30 * 60_000,
  });

  const m = useSafeMutation(({ b }: { b: AddBody; mode: "save" | "rule" }, key) => api.beneficiaries.create(b, key), {
    onSuccess: (res, { mode }) => {
      for (const k of INVALIDATE) qc.invalidateQueries({ queryKey: k });
      toast.success("Beneficiary added");
      onClose();
      const id = idFrom(res, "beneficiary");
      if (mode === "rule" && id) onCreateRule?.(id);
    },
  });
  const err = m.error;
  const code = err instanceof ApiError ? err.code : "";
  const errors = {
    bank: (touched && !bankCode ? "Choose the recipient's bank" : undefined) ?? (code === "UNKNOWN_BANK" ? (err as ApiError).message : undefined),
    account:
      (touched && !account ? "Enter the 10-digit account number" : touched && !NUBAN.test(account) ? "Account numbers are 10 digits" : undefined) ??
      (code === "ACCOUNT_NOT_FOUND" ? (err as ApiError).message : undefined) ??
      (ready && resolve.isError ? (resolve.error instanceof ApiError ? resolve.error.message : "We couldn't verify this account.") : undefined),
  };
  const fieldLevel = ["UNKNOWN_BANK", "ACCOUNT_NOT_FOUND"].includes(code);

  const submit = (mode: "save" | "rule") => (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!bankCode || !NUBAN.test(account) || !category || !resolve.isSuccess) return;
    m.mutate({ b: { bankCode, accountNumber: account, categoryId: category, ...(narration.trim() ? { narration: narration.trim() } : {}) }, mode });
  };

  return (
    <ModalForm
      onSubmit={submit("rule")}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" className="font-normal" disabled={m.locked || m.isPending} onClick={() => submit("save")()}>
            Save
          </Button>
          <Button type="submit" size="lg" className="font-normal" loading={m.isPending} disabled={m.locked}>
            Create Rule
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!fieldLevel && <FormError error={err} />}
        <Field label="Bank Name" required error={errors.bank}>
          <Select fieldSize="lg" value={bankCode} onChange={(e) => setBankCode(e.target.value)} className={cn(!bankCode && "text-placeholder")}>
            <option value="" disabled>
              {banks.isPending ? "Loading banks…" : "e.g Access bank"}
            </option>
            {(banks.data ?? []).map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Field label="Account Number (10 Digits)" error={errors.account}>
              <Input
                fieldSize="lg"
                inputMode="numeric"
                autoComplete="off"
                placeholder="e.g 1234567898"
                value={account}
                onChange={(e) => setAccount(e.target.value.replace(/\D/g, "").slice(0, 10))}
              />
            </Field>
            <div aria-live="polite">
              {ready && resolve.isFetching && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Verifying account…
                </p>
              )}
              {ready && resolve.isSuccess && !resolve.isFetching && (
                <p className="flex items-center gap-2 text-lg text-[#14ae1c]">
                  {resolve.data.accountName}
                  <CircleCheck className="size-6 fill-[#14ae1c] text-white" aria-label="Verified" />
                </p>
              )}
            </div>
          </div>
          <Field label="Select Category">
            <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
          </Field>
        </div>
        <Field label="Payment Narration / Reference Note (optional)" error={err instanceof ApiError ? err.fieldErrors.narration : undefined}>
          <Input fieldSize="lg" value={narration} maxLength={100} placeholder="e.g., payment for rent" onChange={(e) => setNarration(e.target.value)} />
        </Field>
      </div>
    </ModalForm>
  );
}

function EditForm({ b, onClose }: { b: Beneficiary; onClose: () => void }) {
  const qc = useQueryClient();
  const categories = useCategories().data ?? [];
  const [categoryId, setCategoryId] = useState(b.categoryId ?? "");
  const [narration, setNarration] = useState(b.narration ?? "");
  const [status, setStatus] = useState<ActiveStatus>(b.status === "paused" ? "paused" : "active");
  const category = categoryId || categories[0]?.id || "";
  const m = useSafeMutation((body: { categoryId: string; narration: string; status: ActiveStatus }, key) => api.beneficiaries.update(b.id, body, key), {
    onSuccess: () => {
      for (const k of INVALIDATE) qc.invalidateQueries({ queryKey: k });
      toast.success("Beneficiary updated");
      onClose();
    },
  });
  return (
    <ModalForm
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate({ categoryId: category, narration: narration.trim(), status });
      }}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" className="font-normal" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="lg" className="font-normal" loading={m.isPending} disabled={m.locked}>
            Save Changes
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        <FormError error={m.error} />
        <div className="rounded-[12px] bg-[#f9f9f9] px-4 py-3">
          <p className="text-lg text-ink">{b.accountName}</p>
          <p className="text-sm text-muted">
            {b.bankName} · {b.accountNumber}
          </p>
        </div>
        <Field label="Select Category">
          <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
        </Field>
        <Field label="Payment Narration / Reference Note (optional)">
          <Input fieldSize="lg" value={narration} maxLength={100} placeholder="e.g., payment for rent" onChange={(e) => setNarration(e.target.value)} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-label">Status</span>
          <SegmentedControl
            label="Beneficiary status"
            className="self-start"
            options={[
              { value: "active", label: "Active" },
              { value: "paused", label: "Paused" },
            ]}
            value={status}
            onChange={setStatus}
          />
          <p className="text-sm text-muted">Paused beneficiaries are skipped when your salary splits.</p>
        </div>
      </div>
    </ModalForm>
  );
}
