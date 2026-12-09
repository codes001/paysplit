"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/choice";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type { AccentColor, AllocationMethod, Category, DestinationType, Income, SplitRule } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatNaira, koboToInput, parseNairaInput, parsePercentInput } from "@/lib/money";
import { qk, useBanks, useCategories, useWallets } from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { MoneyBagIcon, PeopleIcon } from "./setup-icons";
import { ACCENT_COLORS, ACCENT_SWATCH, bpsToPercent, formatNairaTyping, idFrom, NUBAN, ordinal } from "./setup-state";
import { FooterButtons, NairaInput, Row, StepFrame } from "./wizard-ui";

type Common = { header: ReactNode };

/** The backend's message for this field, when its error is about this field. */
function fieldMsg(err: unknown, field: string, codes: string[] = []): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  return err.fieldErrors[field] ?? (codes.includes(err.code) ? err.message : undefined);
}
/** Errors not shown next to a field go in the banner at the top. */
const isFieldLevel = (err: unknown, fields: string[], codes: string[]) =>
  err instanceof ApiError && (codes.includes(err.code) || fields.some((f) => err.fieldErrors[f]));

const CAPITAL = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Field passes id / aria-* down, so these wrappers forward the rest of their props to the control. */
type Passthrough = Record<string, unknown>;

export function CategorySelect({
  value,
  onChange,
  categories,
  ...rest
}: { value: string; onChange: (v: string) => void; categories: Category[] } & Passthrough) {
  return (
    <Select {...rest} fieldSize="lg" value={value} onChange={(e) => onChange(e.target.value)} className={cn(!value && "text-placeholder")}>
      {!categories.length && <option value="">Loading…</option>}
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}

/** Native select (keyboard + screen-reader friendly); the swatch mirrors the selected colour. */
export function AccentSelect({ value, onChange, ...rest }: { value: AccentColor; onChange: (v: AccentColor) => void } & Passthrough) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-8 -translate-y-1/2 rounded-full"
        style={{ background: ACCENT_SWATCH[value] }}
      />
      <Select {...rest} fieldSize="lg" value={value} onChange={(e) => onChange(e.target.value as AccentColor)} className="pl-14">
        {ACCENT_COLORS.map((c) => (
          <option key={c} value={c}>
            {CAPITAL(c)}
          </option>
        ))}
      </Select>
    </div>
  );
}

/* ───────────────────────── Step 1 — Income (setup-1) ───────────────────────── */

export function IncomeStep({
  header,
  initial,
  onDone,
  onSkip,
}: Common & { initial: Income | null; onDone: (income: Income) => void; onSkip: () => void }) {
  const [employer, setEmployer] = useState(initial?.employerName ?? "");
  const [amount, setAmount] = useState(initial ? formatNairaTyping(koboToInput(initial.monthlyAmount)) : "");
  const [payday, setPayday] = useState(initial ? String(initial.paydayDay) : "");
  const [touched, setTouched] = useState(false);

  const kobo = parseNairaInput(amount);
  const errors = {
    employer: !employer.trim() ? "Enter your employer's name" : employer.trim().length > 120 ? "Use 120 characters or fewer" : undefined,
    amount: !amount ? "Enter your monthly salary" : !kobo ? "Enter a valid amount" : undefined,
    payday: !payday ? "Choose the day you're usually paid" : undefined,
  };
  const invalid = Object.values(errors).some(Boolean);

  const m = useSafeMutation((b: Income, key) => api.setup.putIncome(b, key), { onSuccess: (_, b) => onDone(b) });
  const err = m.error;
  const fields = ["employerName", "monthlyAmount", "paydayDay"];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid || !kobo) return;
    const body = { employerName: employer.trim(), monthlyAmount: kobo, paydayDay: Number(payday) };
    // Nothing changed since it was saved: no need to call the API again.
    if (initial && initial.employerName === body.employerName && initial.monthlyAmount === kobo && initial.paydayDay === body.paydayDay) {
      return onDone(body);
    }
    m.mutate(body);
  };

  return (
    <StepFrame
      header={header}
      title="Salary Income Source"
      onSubmit={submit}
      footer={<FooterButtons secondary="Skip" onSecondary={onSkip} primary="Next" loading={m.isPending} disabled={m.locked} />}
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!isFieldLevel(err, fields, []) && <FormError error={err} />}
        <Field label="Employer" error={(touched && errors.employer) || fieldMsg(err, "employerName")}>
          <Input
            fieldSize="lg"
            value={employer}
            maxLength={120}
            autoComplete="organization"
            placeholder="Talent Nation"
            onChange={(e) => setEmployer(e.target.value)}
          />
        </Field>
        <Row>
          <Field label="Monthly Salary Amount" error={(touched && errors.amount) || fieldMsg(err, "monthlyAmount")}>
            <NairaInput value={amount} onValueChange={setAmount} placeholder="₦850,000" />
          </Field>
          <Field label="Expected Payday Day of Month" error={(touched && errors.payday) || fieldMsg(err, "paydayDay")}>
            <Select fieldSize="lg" value={payday} onChange={(e) => setPayday(e.target.value)} className={cn(!payday && "text-placeholder")}>
              <option value="" disabled>
                Select day
              </option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {ordinal(d)}
                  {d > 28 ? " (or last day of shorter months)" : ""}
                </option>
              ))}
            </Select>
          </Field>
        </Row>
      </div>
    </StepFrame>
  );
}

/* ───────────────────────── Step 2 — Wallet (setup-2) ───────────────────────── */

type WalletBody = { name: string; categoryId: string; accentColor: AccentColor; targetAmount: number | null };

export function WalletStep({
  header,
  doneBefore,
  onDone,
  onBack,
}: Common & { doneBefore: boolean; onDone: (walletId: string | null) => void; onBack: () => void }) {
  const qc = useQueryClient();
  const categories = useCategories().data ?? [];
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accent, setAccent] = useState<AccentColor>("green");
  const [target, setTarget] = useState("");
  const [noTarget, setNoTarget] = useState(false);
  const [touched, setTouched] = useState(false);
  /** The wallet created in this session, and what it was created with. */
  const [saved, setSaved] = useState<{ id: string; body: string } | null>(null);

  const category = categoryId || categories[0]?.id || "";
  const targetKobo = parseNairaInput(target);
  const errors = {
    name: !name.trim() ? "Give this wallet a name" : undefined,
    target: !noTarget && target && !targetKobo ? "Enter a valid amount" : undefined,
  };

  const m = useSafeMutation(
    ({ body, id }: { body: WalletBody; id?: string }, key) => (id ? api.wallets.update(id, body, key) : api.wallets.create(body, key)),
    {
      onSuccess: (res, { body, id }) => {
        const walletId = id ?? idFrom(res, "wallet");
        qc.invalidateQueries({ queryKey: qk.wallets });
        if (walletId) setSaved({ id: walletId, body: JSON.stringify(body) });
        onDone(walletId);
      },
    },
  );
  const err = m.error;
  const fields = ["name", "categoryId", "accentColor", "targetAmount"];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Already set up in an earlier session and nothing typed now: just move on.
    if (doneBefore && !saved && !name && !target) return onDone(null);
    setTouched(true);
    if (errors.name || errors.target || !category) return;
    const body: WalletBody = {
      name: name.trim(),
      categoryId: category,
      accentColor: accent,
      targetAmount: noTarget || !targetKobo ? null : targetKobo,
    };
    if (saved && saved.body === JSON.stringify(body)) return onDone(saved.id);
    m.mutate({ body, id: saved?.id });
  };

  return (
    <StepFrame
      header={header}
      title="Create First Wallet"
      onSubmit={submit}
      footer={<FooterButtons secondary="Go Back" onSecondary={onBack} primary="Next" loading={m.isPending} disabled={m.locked} />}
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!isFieldLevel(err, fields, ["WALLET_NAME_TAKEN", "INVALID_CATEGORY"]) && <FormError error={err} />}
        <Row>
          <Field label="Wallet Name" required error={(touched && errors.name) || fieldMsg(err, "name", ["WALLET_NAME_TAKEN"])}>
            <Input fieldSize="lg" value={name} maxLength={60} placeholder="e.g Children school fees" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Select Category" error={fieldMsg(err, "categoryId", ["INVALID_CATEGORY"])}>
            <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
          </Field>
        </Row>
        <Row>
          <div className="flex flex-col gap-3">
            <Field label="Budget Target Amount (₦)" error={(touched && errors.target) || fieldMsg(err, "targetAmount")}>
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
          <Field label="Accent Color" error={fieldMsg(err, "accentColor")}>
            <AccentSelect value={accent} onChange={setAccent} />
          </Field>
        </Row>
      </div>
    </StepFrame>
  );
}

/* ─────────────────────── Step 3 — Recipient (setup-3) ─────────────────────── */

type BeneficiaryBody = { bankCode: string; accountNumber: string; categoryId: string; narration?: string };

export function RecipientStep({
  header,
  doneBefore,
  onDone,
  onBack,
}: Common & { doneBefore: boolean; onDone: (beneficiaryId: string | null) => void; onBack: () => void }) {
  const qc = useQueryClient();
  const banks = useBanks();
  const categories = useCategories().data ?? [];
  const [bankCode, setBankCode] = useState("");
  const [account, setAccount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [narration, setNarration] = useState("");
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState<{ id: string; body: BeneficiaryBody } | null>(null);

  const category = categoryId || categories[0]?.id || "";
  const ready = !!bankCode && NUBAN.test(account);

  // "Call when the 10th digit is entered" — the API caches results for 30 minutes.
  const resolve = useQuery({
    queryKey: ["account-lookup", bankCode, account],
    queryFn: () => api.beneficiaries.resolve({ bankCode, accountNumber: account }),
    enabled: ready,
    retry: false,
    staleTime: 30 * 60_000,
  });

  const errors = {
    bank: !bankCode ? "Choose the recipient's bank" : undefined,
    account: !account ? "Enter the 10-digit account number" : !NUBAN.test(account) ? "Account numbers are 10 digits" : undefined,
  };

  const m = useSafeMutation(
    ({ body, id }: { body: BeneficiaryBody; id?: string }, key) =>
      id ? api.beneficiaries.update(id, { categoryId: body.categoryId, narration: body.narration ?? "" }, key) : api.beneficiaries.create(body, key),
    {
      onSuccess: (res, { body, id }) => {
        const beneficiaryId = id ?? idFrom(res, "beneficiary");
        qc.invalidateQueries({ queryKey: ["beneficiaries"] });
        if (beneficiaryId) setSaved({ id: beneficiaryId, body });
        onDone(beneficiaryId);
      },
    },
  );
  const err = m.error;
  const accountCodes = ["ACCOUNT_NOT_FOUND", "UNKNOWN_BANK"];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (doneBefore && !saved && !bankCode && !account) return onDone(null);
    setTouched(true);
    if (errors.bank || errors.account || !category) return;
    if (!resolve.isSuccess) return; // name must resolve first; its error is shown under the field
    const body: BeneficiaryBody = { bankCode, accountNumber: account, categoryId: category, ...(narration.trim() ? { narration: narration.trim() } : {}) };
    if (saved && saved.body.bankCode === bankCode && saved.body.accountNumber === account) {
      // Same account: only category / narration can change.
      if (JSON.stringify(saved.body) === JSON.stringify(body)) return onDone(saved.id);
      return m.mutate({ body, id: saved.id });
    }
    m.mutate({ body });
  };

  const resolveError = resolve.error instanceof ApiError ? resolve.error.message : resolve.isError ? "We couldn't verify this account." : undefined;

  return (
    <StepFrame
      header={header}
      title="Create First Recipient/Beneficiary"
      onSubmit={submit}
      footer={<FooterButtons secondary="Go Back" onSecondary={onBack} primary="Create Split Rule" loading={m.isPending} disabled={m.locked} />}
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!isFieldLevel(err, ["bankCode", "accountNumber", "categoryId", "narration"], [...accountCodes, "INVALID_CATEGORY"]) && <FormError error={err} />}
        <div className="flex flex-col gap-5 rounded-[16px] border border-[#eaecf0] p-4 sm:p-6">
          <Field label="Bank Name" required error={(touched && errors.bank) || fieldMsg(err, "bankCode", ["UNKNOWN_BANK"]) || (banks.isError ? (banks.error as Error).message : undefined)}>
            <Select fieldSize="lg" value={bankCode} onChange={(e) => setBankCode(e.target.value)} className={cn(!bankCode && "text-placeholder")} autoComplete="off">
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
          <Row>
            <div className="flex flex-col gap-2">
              <Field
                label="Account Number (10 Digits)"
                error={(touched && errors.account) || fieldMsg(err, "accountNumber", ["ACCOUNT_NOT_FOUND"]) || (ready ? resolveError : undefined)}
              >
                <Input
                  fieldSize="lg"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g 1234567898"
                  value={account}
                  onChange={(e) => setAccount(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              </Field>
              <div aria-live="polite" className="min-h-0">
                {ready && resolve.isFetching && (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Verifying account…
                  </p>
                )}
                {ready && resolve.isSuccess && !resolve.isFetching && (
                  <p className="flex items-center gap-2 text-base text-[#14ae1c] sm:text-lg">
                    <span>{resolve.data.accountName}</span>
                    <CircleCheck className="size-6 fill-[#14ae1c] text-white" aria-label="Verified" />
                  </p>
                )}
              </div>
            </div>
            <Field label="Select Category" error={fieldMsg(err, "categoryId", ["INVALID_CATEGORY"])}>
              <CategorySelect value={category} onChange={setCategoryId} categories={categories} />
            </Field>
          </Row>
          <Field label="Payment Narration / Reference Note (optional)" error={fieldMsg(err, "narration")}>
            <Input fieldSize="lg" value={narration} maxLength={100} placeholder="e.g., payment for rent" onChange={(e) => setNarration(e.target.value)} />
          </Field>
        </div>
      </div>
    </StepFrame>
  );
}

/* ───────────────────────── Step 4 — Rule (setup-4) ───────────────────────── */

const PRIORITIES = Array.from({ length: 100 }, (_, i) => i + 1);

function DestinationCard({
  checked,
  onChange,
  icon,
  title,
  description,
}: {
  checked: boolean;
  onChange: () => void;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[12px] border bg-white p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700",
        checked ? "border-black" : "border-[#eaecf0] hover:border-gray-300",
      )}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#f5f5f5]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-6 text-black sm:text-base">{title}</span>
        <span className="block truncate text-sm text-gray-600 sm:text-[15px]">{description}</span>
      </span>
      <input type="radio" name="destinationType" checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full border", checked ? "border-black border-2" : "border-gray-300")}>
        {checked && <span className="size-3 rounded-full bg-black" />}
      </span>
    </label>
  );
}

export function RuleStep({
  header,
  walletId,
  beneficiaryId,
  salaryKobo,
  onDone,
  rule,
  initialType,
  title = "Create First Split Rule",
  submitLabel = "Complete Setup & Launch Dashboard",
}: Common & {
  walletId: string | null;
  beneficiaryId: string | null;
  salaryKobo: number | null;
  onDone: () => void;
  /** Edit this rule (PATCH) instead of creating one. */
  rule?: SplitRule | null;
  initialType?: DestinationType;
  title?: string;
  submitLabel?: string;
}) {
  const qc = useQueryClient();
  const wallets = useWallets();
  const beneficiaries = useQuery({
    queryKey: qk.beneficiaries({ limit: 100 }),
    queryFn: () => api.beneficiaries.list({ limit: 100 }),
  });
  const [name, setName] = useState(rule?.name ?? "");
  const [priority, setPriority] = useState(String(rule?.priority ?? 10));
  const [type, setType] = useState<DestinationType>(rule?.destinationType ?? initialType ?? (beneficiaryId && !walletId ? "beneficiary" : "wallet"));
  const [picked, setPicked] = useState<{ wallet?: string; beneficiary?: string }>({
    wallet: rule?.walletId ?? undefined,
    beneficiary: rule?.beneficiaryId ?? undefined,
  });
  const [method, setMethod] = useState<AllocationMethod>(rule?.method ?? "fixed");
  const [value, setValue] = useState(() =>
    !rule || !Number.isFinite(Number(rule.value))
      ? ""
      : rule.method === "percentage"
        ? String(Number(rule.value))
        : formatNairaTyping(koboToInput(Math.round(Number(rule.value)))),
  );
  const [touched, setTouched] = useState(false);

  const walletList = wallets.data ?? [];
  const beneficiaryList = beneficiaries.data?.items ?? [];
  // Default to what was just created in the previous steps.
  const destWallet = picked.wallet ?? walletId ?? walletList[0]?.id ?? "";
  const destBeneficiary = picked.beneficiary ?? beneficiaryId ?? beneficiaryList[0]?.id ?? "";
  const destination = type === "wallet" ? destWallet : destBeneficiary;

  const kobo = method === "fixed" ? parseNairaInput(value) : null;
  const bps = method === "percentage" ? parsePercentInput(value) : null;
  const errors = {
    name: !name.trim() ? "Give this rule a name" : undefined,
    destination: !destination ? (type === "wallet" ? "Choose a wallet" : "Choose a beneficiary") : undefined,
    value: !value
      ? method === "fixed"
        ? "Enter an amount"
        : "Enter a percentage"
      : method === "fixed"
        ? !kobo
          ? "Enter a valid amount"
          : salaryKobo && kobo > salaryKobo
            ? `This is more than your monthly salary (${formatNaira(salaryKobo)})`
            : undefined
        : !bps
          ? "Enter a percentage between 0.01 and 100"
          : undefined,
  };

  const m = useSafeMutation((b: api.RuleInput, key) => (rule ? api.splitRules.update(rule.id, b, key) : api.splitRules.create(b, key)), {
    onSuccess: () => {
      for (const key of [qk.setupProgress, ["split-rules"], ["dashboard"], qk.wallets, ["beneficiaries"], qk.me]) qc.invalidateQueries({ queryKey: key });
      onDone();
    },
  });
  const err = m.error;
  const valueCodes = ["ALLOCATION_EXCEEDS_SALARY", "INVALID_RULE_VALUE"];
  const destCodes = ["DESTINATION_HAS_RULE", "DESTINATION_NOT_FOUND"];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return;
    m.mutate({
      name: name.trim(),
      priority: Number(priority),
      destinationType: type,
      ...(type === "wallet" ? { walletId: destWallet } : { beneficiaryId: destBeneficiary }),
      method,
      // Fixed amounts are kobo; percentages are percent of salary (12.5), not basis points.
      value: method === "fixed" ? kobo! : bpsToPercent(bps!),
      status: rule?.status ?? "active",
    });
  };

  return (
    <StepFrame
      header={header}
      title={title}
      onSubmit={submit}
      footer={
        <Button type="submit" size="lg" className="w-full text-[15px] sm:text-base" loading={m.isPending} disabled={m.locked}>
          {submitLabel}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!isFieldLevel(err, ["name", "priority", "walletId", "beneficiaryId", "value", "method"], [...valueCodes, ...destCodes]) && (
          <FormError error={err} />
        )}
        <Row>
          <Field label="Rule Name" required error={(touched && errors.name) || fieldMsg(err, "name")}>
            <Input fieldSize="lg" value={name} maxLength={80} placeholder="e.g Payment for gbese" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Priority" error={fieldMsg(err, "priority")}>
            <Select fieldSize="lg" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
        </Row>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-label">
            Destination Type
            <span className="text-danger" aria-hidden>
              {" "}
              *
            </span>
          </legend>
          <div className="flex flex-col gap-3 sm:flex-row">
            <DestinationCard
              checked={type === "wallet"}
              onChange={() => setType("wallet")}
              icon={<MoneyBagIcon className="size-6 text-black" />}
              title="Move to Wallet"
              description="Internal budget, savings account"
            />
            <DestinationCard
              checked={type === "beneficiary"}
              onChange={() => setType("beneficiary")}
              icon={<PeopleIcon className="size-6 text-gray-700" />}
              title="Send to Beneficiary"
              description="External bank payout"
            />
          </div>
        </fieldset>

        {type === "wallet" ? (
          <Field
            label="Select Wallet"
            required
            error={(touched && errors.destination) || fieldMsg(err, "walletId", destCodes) || (wallets.isError ? (wallets.error as Error).message : undefined)}
          >
            <Select fieldSize="lg" value={destWallet} onChange={(e) => setPicked((p) => ({ ...p, wallet: e.target.value }))} className="text-placeholder">
              {!walletList.length && <option value="">{wallets.isPending ? "Loading wallets…" : "No wallets yet — go back to create one"}</option>}
              {walletList.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (current bal: {formatNaira(Number.isSafeInteger(w.balance) ? w.balance : 0, { fixed: true })})
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field
            label="Select Beneficiary"
            required
            error={(touched && errors.destination) || fieldMsg(err, "beneficiaryId", destCodes) || (beneficiaries.isError ? (beneficiaries.error as Error).message : undefined)}
          >
            <Select fieldSize="lg" value={destBeneficiary} onChange={(e) => setPicked((p) => ({ ...p, beneficiary: e.target.value }))} className="text-placeholder">
              {!beneficiaryList.length && <option value="">{beneficiaries.isPending ? "Loading beneficiaries…" : "No beneficiaries yet — go back to add one"}</option>}
              {beneficiaryList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.accountName} · {b.bankName} ({b.accountNumber.slice(-4).padStart(b.accountNumber.length, "•")})
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium text-label">
            Allocation Method &amp; Value
            <span className="text-danger" aria-hidden>
              {" "}
              *
            </span>
          </span>
          <SegmentedControl
            label="Allocation method"
            className="self-start"
            options={[
              { value: "fixed", label: "Fixed Amount (₦)" },
              { value: "percentage", label: "Percentage (%)" },
            ]}
            value={method}
            onChange={(v) => {
              setMethod(v);
              setValue("");
            }}
          />
          <Field label={<span className="sr-only">{method === "fixed" ? "Amount in naira" : "Percentage of salary"}</span>} error={(touched && errors.value) || fieldMsg(err, "value", valueCodes)}>
            {method === "fixed" ? (
              <NairaInput value={value} onValueChange={setValue} placeholder="e.g ₦30,000" />
            ) : (
              <Input
                fieldSize="lg"
                inputMode="decimal"
                placeholder="e.g 20%"
                value={value}
                onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
              />
            )}
          </Field>
          {method === "percentage" && bps && salaryKobo ? (
            <p className="-mt-1 text-sm text-muted">≈ {formatNaira(Math.floor((salaryKobo * bps) / 10_000))} of your {formatNaira(salaryKobo)} salary</p>
          ) : null}
        </div>
      </div>
    </StepFrame>
  );
}
