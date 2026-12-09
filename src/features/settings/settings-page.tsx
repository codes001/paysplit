"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CopyIcon } from "@/components/ui/copy-icon";
import {
  ErrorState,
  FormError,
  RetryCountdown,
  Skeleton,
} from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { PageHeader, PagePanel } from "@/components/shell/page-header";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import type {
  NotificationChannelPrefs,
  NotificationPrefs,
} from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { validateProfileImage } from "@/lib/files";
import { formatNaira, koboToInput, parseNairaInput } from "@/lib/money";
import {
  isKycApproved,
  qk,
  useCategories,
  useMe,
  useSalaryAccount,
  useWallets,
} from "@/lib/queries";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { ACCENTS, WalletGlyph } from "@/features/dashboard/wallet-list";
import { phoneError, toE164 } from "@/features/kyc/kyc-state";
import { Tabs } from "@/features/ledger/table";
import { formatNairaTyping, ordinal } from "@/features/setup/setup-state";
import { NairaInput } from "@/features/setup/wizard-ui";
import { ChangePasswordModal } from "./change-password-modal";
import {
  CHANNELS,
  dottedDate,
  monthYear,
  normalisePrefs,
  normaliseProfile,
  PREF_KEYS,
  splitPhone,
  type Profile,
} from "./data";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "";

/** Profile & Setting (design: Profile__Setting). */
export function SettingsPage() {
  const me = useMe();
  const raw = useQuery({ queryKey: qk.profile, queryFn: api.users.profile });
  const p =
    raw.data !== undefined || raw.isError
      ? normaliseProfile(raw.data, {
          user: me.data?.user as Record<string, unknown> | undefined,
        })
      : null;
  const kycDone = isKycApproved(
    me.data?.onboarding?.kycStatus as string | undefined,
  );

  return (
    <>
      <PageHeader
        title="Profile & Setting"
        crumbs={[
          { href: "/dashboard", label: "Dashboard" },
          { label: "Profile & Setting" },
        ]}
      />
      <PagePanel>
        {raw.isError && !me.data ? (
          <ErrorState error={raw.error} onRetry={() => raw.refetch()} />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,388px)_minmax(0,1fr)] lg:items-start">
            <ProfileColumn p={p} />
            <div className="flex flex-col gap-6 rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2 pb-3">
              {p ? (
                <>
                  <PersonalDetails
                    key={`pd-${p.firstName}-${p.lastName}-${p.phone}`}
                    p={p}
                    namesLocked={kycDone}
                  />
                  <IncomeSection
                    key={`inc-${p.income?.monthlyAmount}-${p.income?.paydayDay}`}
                    p={p}
                  />
                  <Notifications initial={p.prefs} />
                  <Security p={p} onChanged={() => raw.refetch()} />
                </>
              ) : (
                <div className="flex flex-col gap-4 p-4">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-40 w-full rounded-[20px]" />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </PagePanel>
    </>
  );
}

/* ───────────── Left column ───────────── */

function ProfileColumn({ p }: { p: Profile | null }) {
  const qc = useQueryClient();
  const account = useSalaryAccount();
  const wallets = useWallets();
  const categories = useCategories().data ?? [];
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const upload = useSafeMutation(
    (f: File, key) => {
      const form = new FormData();
      form.append("image", f);
      return api.users.uploadImage(form, key);
    },
    {
      onSuccess: () => {
        for (const k of [qk.me, qk.profile])
          qc.invalidateQueries({ queryKey: k });
        toast.success("Profile photo updated");
      },
    },
  );
  const name = p ? `${p.firstName} ${p.lastName}`.trim() : "";
  const acctNumber =
    p?.account.number ??
    (account.data?.status === "active" ? account.data.accountNumber : null);
  const acctName = p?.account.name ?? account.data?.accountName ?? name;
  const bank = p?.account.bank ?? account.data?.bankName;
  const list = wallets.data ?? [];
  const copy = (v: string, what: string) =>
    navigator.clipboard
      .writeText(v)
      .then(() => toast.success(`${what} copied`));

  return (
    <aside
      className="flex flex-col gap-5 rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2 pb-3"
      aria-label="Profile summary"
    >
      {/* Profile card */}
      <section className="rounded-[20px] bg-gradient-to-b from-[#ebf7ff] to-[#fafcff] px-5 pt-5 pb-6">
        <div className="flex items-center gap-4 border-b border-[#e4e4e4] pb-5">
          {p?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.image}
              alt=""
              className="size-[72px] rounded-full border-4 border-white object-cover shadow-sm"
            />
          ) : (
            <span
              aria-hidden
              className="grid size-[72px] place-items-center rounded-full border-4 border-white bg-brand-100 text-xl font-semibold text-brand-800 shadow-sm"
            >
              {p
                ? `${p.firstName[0] ?? ""}${p.lastName[0] ?? ""}` || (
                    <UserIcon className="size-7" />
                  )
                : ""}
            </span>
          )}
          <div className="min-w-0">
            {p ? (
              <h2 className="truncate text-2xl text-black sm:text-[28px]">
                {name || "—"}
              </h2>
            ) : (
              <Skeleton className="h-8 w-40" />
            )}
            <p className="text-base text-[#7c7c7c]">Tier {p?.tier ?? "1"}</p>
          </div>
        </div>
        <dl className="flex flex-col gap-3 py-5 text-base">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#7c7c7c]">Account ID:</dt>
            <dd className="flex items-center gap-2 text-ink">
              {p?.accountId ?? "—"}
              {p?.accountId && (
                <button
                  type="button"
                  onClick={() => copy(p.accountId!, "Account ID")}
                  className="grid size-8 place-items-center rounded-md hover:bg-white"
                  aria-label="Copy account ID"
                >
                  <CopyIcon color="#000" className="size-6" />
                </button>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#7c7c7c]">Member since:</dt>
            <dd className="text-ink">{monthYear(p?.memberSince ?? null)}</dd>
          </div>
        </dl>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const err = await validateProfileImage(f);
            setPhotoError(err);
            if (!err) upload.mutate(f);
          }}
        />
        <Button
          variant="secondary"
          size="lg"
          className="w-full border-brand-500 font-normal text-brand-700 hover:bg-brand-50"
          loading={upload.isPending}
          disabled={upload.locked}
          onClick={() => fileRef.current?.click()}
        >
          Change profile photo
        </Button>
        {(photoError || !!upload.error) && (
          <div className="mt-3" role="alert">
            {photoError ? (
              <p className="text-sm text-danger">{photoError}</p>
            ) : (
              <FormError error={upload.error} />
            )}
          </div>
        )}
      </section>

      {/* Account details */}
      <section aria-labelledby="acct-title">
        <h2 id="acct-title" className="px-4 pt-3 pb-3 text-xl text-ink">
          Account Details
        </h2>
        <div className="rounded-[20px] border border-[#e9e9e9] bg-white p-5">
          {acctNumber ? (
            <dl className="flex flex-col gap-4">
              <div>
                <div className="flex items-start justify-between">
                  <dt className="text-base text-gray-500">Account Number:</dt>
                  <button
                    type="button"
                    onClick={() => copy(acctNumber, "Account number")}
                    className="grid size-9 place-items-center rounded-md hover:bg-gray-50"
                    aria-label="Copy account number"
                  >
                    <CopyIcon color="#000" className="size-7" />
                  </button>
                </div>
                <dd className="text-[36px] leading-tight text-black tabular-nums sm:text-[40px]">
                  {acctNumber}
                </dd>
              </div>
              <div>
                <dt className="text-base text-gray-500">Account Name:</dt>
                <dd className="text-lg text-black">{acctName}</dd>
              </div>
              <div>
                <dt className="text-base text-gray-500">Bank Name:</dt>
                <dd className="text-lg text-black">{bank ?? "—"}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-base text-[#414141]">
              {account.data?.status === "pending"
                ? "Your dedicated account is being created. It will show here shortly."
                : "Complete KYC to get your dedicated salary account number."}
            </p>
          )}
        </div>
      </section>

      {/* Wallets */}
      <section aria-labelledby="wallets-side-title">
        <h2 id="wallets-side-title" className="px-4 pt-3 pb-3 text-xl text-ink">
          Wallets
        </h2>
        {wallets.isPending ? (
          <Skeleton className="h-40 w-full rounded-[16px]" />
        ) : list.length ? (
          <ul className="flex flex-col rounded-[16px]">
            {list.map((w) => {
              const a = ACCENTS[w.accentColor] ?? ACCENTS.blue;
              const cat =
                w.category?.name ??
                categories.find((c) => c.id === w.categoryId)?.name ??
                "";
              const bal = Number.isSafeInteger(w.balance)
                ? w.balance
                : Math.round(Number(w.balance) || 0);
              return (
                <li key={w.id} className="-mt-3 first:mt-0">
                  <Link
                    href={`/destinations/wallets/${w.id}`}
                    className="flex items-center gap-3 rounded-[16px] px-5 pt-4 pb-6"
                    style={{
                      background: `linear-gradient(180deg, ${a.tint}, #ffffff00 140%)`,
                    }}
                  >
                    <span
                      aria-hidden
                      className="grid size-10 shrink-0 place-items-center rounded-[8px] text-white"
                      style={{ background: a.tile }}
                    >
                      <WalletGlyph
                        text={`${cat} ${w.name}`}
                        className="size-6"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium text-[#171918]">
                        {w.name}
                      </span>
                      <span className="block truncate text-sm text-[#5f5f5f]">
                        {cat}
                      </span>
                    </span>
                    <span className="text-lg whitespace-nowrap text-[#171918]">
                      {formatNaira(bal)}
                    </span>
                    <ChevronRight className="size-5 shrink-0" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-[16px] bg-white px-5 py-6 text-base text-[#414141]">
            No wallets yet.{" "}
            <Link
              href="/destinations?create=wallet"
              className="text-brand-700 hover:underline"
            >
              Create one
            </Link>
          </p>
        )}
      </section>

      {/* Help */}
      <section aria-labelledby="help-title">
        <h2 id="help-title" className="px-4 pt-3 pb-3 text-xl text-ink">
          Here to help
        </h2>
        <div className="rounded-[20px] border border-[#e9e9e9] bg-white p-5">
          <p className="text-base text-[#5f5f5f]">
            Questions about your account? Our support team is available around
            the clock.
          </p>
          {SUPPORT_EMAIL && (
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("PaySplit support")}`}
              className="mt-5 inline-flex items-center gap-1 text-base text-brand-700 hover:underline"
            >
              Contact support <ArrowRight className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </section>
    </aside>
  );
}

/* ───────────── Right column sections ───────────── */

function Section({
  title,
  id,
  children,
}: {
  title: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="px-4 pt-4 pb-4 text-xl text-ink sm:text-2xl">
        {title}
      </h2>
      <div className="rounded-[20px] border border-[#e9e9e9] bg-white p-4 sm:p-5">
        {children}
      </div>
    </section>
  );
}

/** Save / Cancel row shown only when a section has unsaved changes. */
function SaveBar({
  dirty,
  busy,
  locked,
  onCancel,
}: {
  dirty: boolean;
  busy: boolean;
  locked?: boolean;
  onCancel: () => void;
}) {
  if (!dirty) return null;
  return (
    <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[#eeeeee] pt-4">
      <Button
        type="button"
        variant="secondary"
        onClick={onCancel}
        className="font-normal"
      >
        Cancel
      </Button>
      <Button
        type="submit"
        loading={busy}
        disabled={locked}
        className="font-normal"
      >
        Save changes
      </Button>
    </div>
  );
}

function PersonalDetails({
  p,
  namesLocked,
}: {
  p: Profile;
  namesLocked: boolean;
}) {
  const qc = useQueryClient();
  const countries = useQuery({
    queryKey: qk.kycCountries,
    queryFn: api.kyc.countries,
    staleTime: Infinity,
  });
  const list = (countries.data ?? []).filter((c) => c.dialCode);
  const dialCodes = list.map((c) => c.dialCode);
  const initial = splitPhone(p.phone, dialCodes);
  const defaultCountry =
    list.find((c) => c.code === p.countryCode) ??
    list.find((c) => c.dialCode === initial.dial) ??
    list.find((c) => c.code === "NG");
  const [first, setFirst] = useState(p.firstName);
  const [last, setLast] = useState(p.lastName);
  const [country, setCountry] = useState<string | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const cc = country ?? defaultCountry?.code ?? "NG";
  const dial = list.find((c) => c.code === cc)?.dialCode ?? "+234";
  const localValue = local ?? initial.local;
  const phone = localValue ? toE164(dial, localValue) : "";
  const [touched, setTouched] = useState(false);

  const changes: Partial<{
    firstName: string;
    lastName: string;
    phoneNumber: string;
  }> = {};
  if (!namesLocked && first.trim() !== p.firstName)
    changes.firstName = first.trim();
  if (!namesLocked && last.trim() !== p.lastName)
    changes.lastName = last.trim();
  if (local !== null && phone !== (p.phone ?? "").replace(/\s+/g, ""))
    changes.phoneNumber = phone;
  const dirty = Object.keys(changes).length > 0 || country !== null;

  const m = useSafeMutation(
    (b: typeof changes, key) => api.users.update(b, key),
    {
      onSuccess: () => {
        for (const k of [qk.me, qk.profile])
          qc.invalidateQueries({ queryKey: k });
        toast.success("Personal details saved");
      },
    },
  );
  const err = m.error instanceof ApiError ? m.error : null;
  const phoneErr =
    (touched && local !== null ? phoneError(cc, localValue) : null) ??
    (err && (err.code === "INVALID_PHONE" || err.fieldErrors.phoneNumber)
      ? (err.fieldErrors.phoneNumber ?? err.message)
      : undefined);
  const nameErr = err?.code === "NAME_LOCKED" ? err.message : undefined;
  const firstErr =
    touched && !first.trim()
      ? "Enter your first name"
      : (err?.fieldErrors.firstName ?? nameErr);
  const lastErr =
    touched && !last.trim()
      ? "Enter your last name"
      : err?.fieldErrors.lastName;

  return (
    <Section title="Personal details" id="personal-title">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (
            !first.trim() ||
            !last.trim() ||
            (local !== null && phoneError(cc, localValue))
          )
            return;
          if (Object.keys(changes).length) m.mutate(changes);
        }}
      >
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!phoneErr &&
          !nameErr &&
          !err?.fieldErrors.firstName &&
          !err?.fieldErrors.lastName && <FormError error={m.error} />}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field
            label="First name"
            error={firstErr}
            hint={
              namesLocked ? "Locked after identity verification." : undefined
            }
          >
            <Input
              fieldSize="lg"
              value={first}
              readOnly={namesLocked}
              autoComplete="given-name"
              onChange={(e) => setFirst(e.target.value)}
              className={cn(namesLocked && "bg-gray-50 text-[#5f5f5f]")}
            />
          </Field>
          <Field
            label="Last name"
            error={lastErr}
            hint={
              namesLocked ? "Locked after identity verification." : undefined
            }
          >
            <Input
              fieldSize="lg"
              value={last}
              readOnly={namesLocked}
              autoComplete="family-name"
              onChange={(e) => setLast(e.target.value)}
              className={cn(namesLocked && "bg-gray-50 text-[#5f5f5f]")}
            />
          </Field>
          <Field
            label="Email address"
            hint="Your sign-in email can't be changed here."
          >
            <Input
              fieldSize="lg"
              value={p.email}
              readOnly
              className="bg-gray-50 text-[#5f5f5f]"
            />
          </Field>
          <Field label="Phone Number" error={phoneErr}>
            <PhoneControl
              dial={dial}
              countries={list.map((c) => ({
                code: c.code,
                label: `${c.name} (${c.dialCode})`,
                dial: c.dialCode,
              }))}
              country={cc}
              onCountry={(c) => {
                setCountry(c);
                if (local === null) setLocal(initial.local);
              }}
              value={localValue}
              onValue={(v) => setLocal(v.replace(/[^\d\s]/g, "").slice(0, 15))}
            />
          </Field>
        </div>
        <SaveBar
          dirty={dirty}
          busy={m.isPending}
          locked={m.locked}
          onCancel={() => {
            setFirst(p.firstName);
            setLast(p.lastName);
            setCountry(null);
            setLocal(null);
            setTouched(false);
            m.reset();
          }}
        />
      </form>
    </Section>
  );
}

/** Dial-code select joined to a number input (design: "+1 ⌄ | 345 567 4567"). */
function PhoneControl({
  dial,
  countries,
  country,
  onCountry,
  value,
  onValue,
  ...rest
}: {
  dial: string;
  countries: { code: string; label: string; dial: string }[];
  country: string;
  onCountry: (c: string) => void;
  value: string;
  onValue: (v: string) => void;
} & Record<string, unknown>) {
  return (
    <div className="flex h-[60px] overflow-hidden rounded-[12px] border border-field bg-white shadow-[var(--shadow-xs)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100 has-[[aria-invalid=true]]:border-danger">
      <label className="relative flex shrink-0 items-center border-r border-field">
        <span className="sr-only">Country code</span>
        <select
          value={country}
          onChange={(e) => onCountry(e.target.value)}
          className="h-full w-[92px] appearance-none bg-transparent pr-7 pl-4 text-base text-ink focus:outline-none"
        >
          {countries.length ? (
            countries.map((c) => (
              <option key={c.code} value={c.code} aria-label={c.label}>
                {c.dial}
              </option>
            ))
          ) : (
            <option value={country}>{dial}</option>
          )}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute right-2 size-4"
        />
      </label>
      <input
        {...rest}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder="803 456 7890"
        className="min-w-0 flex-1 bg-transparent px-4 text-base text-ink placeholder:text-placeholder focus:outline-none"
      />
    </div>
  );
}

function IncomeSection({ p }: { p: Profile }) {
  const qc = useQueryClient();
  const saved = p.income;
  const [employer, setEmployer] = useState(saved?.employerName ?? "");
  const [amount, setAmount] = useState(
    saved ? formatNairaTyping(koboToInput(saved.monthlyAmount)) : "",
  );
  const [payday, setPayday] = useState(saved ? String(saved.paydayDay) : "");
  const [touched, setTouched] = useState(false);
  const kobo = parseNairaInput(amount);
  const dirty =
    employer.trim() !== (saved?.employerName ?? "") ||
    kobo !== (saved?.monthlyAmount ?? null) ||
    payday !== (saved ? String(saved.paydayDay) : "");
  const m = useSafeMutation(
    (
      b: { employerName: string; monthlyAmount: number; paydayDay: number },
      key,
    ) => api.setup.putIncome(b, key),
    {
      onSuccess: () => {
        for (const k of [
          qk.profile,
          qk.income,
          ["split-rules"],
          ["dashboard"],
          qk.setupProgress,
        ])
          qc.invalidateQueries({ queryKey: k });
        toast.success("Salary details saved");
      },
    },
  );
  const err = m.error instanceof ApiError ? m.error : null;
  const errors = {
    employer:
      (touched && !employer.trim()
        ? "Enter your employer's name"
        : undefined) ?? err?.fieldErrors.employerName,
    amount:
      (touched && !kobo ? "Enter your monthly salary" : undefined) ??
      err?.fieldErrors.monthlyAmount,
    payday:
      (touched && !payday ? "Choose the day you're usually paid" : undefined) ??
      err?.fieldErrors.paydayDay,
  };
  const fieldLevel = !!(
    err?.fieldErrors.employerName ||
    err?.fieldErrors.monthlyAmount ||
    err?.fieldErrors.paydayDay
  );

  return (
    <Section title="Salary Income Source" id="income-title">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!employer.trim() || !kobo || !payday) return;
          m.mutate({
            employerName: employer.trim(),
            monthlyAmount: kobo,
            paydayDay: Number(payday),
          });
        }}
      >
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!fieldLevel && <FormError error={m.error} />}
        <div className="flex flex-col gap-5">
          <Field label="Employer" error={errors.employer}>
            <Input
              fieldSize="lg"
              value={employer}
              maxLength={120}
              placeholder="Talent Nation"
              autoComplete="organization"
              onChange={(e) => setEmployer(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Monthly Salary Amount" error={errors.amount}>
              <CurrencyAmount value={amount} onValue={setAmount} />
            </Field>
            <Field label="Expected Payday Day of Month" error={errors.payday}>
              <Select
                fieldSize="lg"
                value={payday}
                onChange={(e) => setPayday(e.target.value)}
                className={cn(!payday && "text-placeholder")}
              >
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
          </div>
        </div>
        <SaveBar
          dirty={dirty}
          busy={m.isPending}
          locked={m.locked}
          onCancel={() => {
            setEmployer(saved?.employerName ?? "");
            setAmount(
              saved ? formatNairaTyping(koboToInput(saved.monthlyAmount)) : "",
            );
            setPayday(saved ? String(saved.paydayDay) : "");
            setTouched(false);
            m.reset();
          }}
        />
      </form>
    </Section>
  );
}

/** "NGN ⌄ | ₦850,000" — salaries are naira only, so the currency is shown but fixed. */
function CurrencyAmount({
  value,
  onValue,
  ...rest
}: { value: string; onValue: (v: string) => void } & Record<string, unknown>) {
  return (
    <div className="flex h-[60px] overflow-hidden rounded-[12px] border border-field bg-white shadow-[var(--shadow-xs)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100 has-[[aria-invalid=true]]:border-danger">
      <span
        className="flex shrink-0 items-center gap-2 border-r border-field px-4 text-base text-ink"
        title="Salaries are paid in naira"
      >
        NGN
        <span className="sr-only">(Nigerian naira)</span>
      </span>
      <NairaInput
        {...rest}
        value={value}
        onValueChange={onValue}
        placeholder="₦850,000"
        className="h-full rounded-none border-0 shadow-none focus:border-0 focus-visible:ring-0"
      />
    </div>
  );
}

const PREF_LABELS: Record<keyof NotificationChannelPrefs, string> = {
  salaryReceived: "When my salary arrives",
  splitCompleted: "When my salary has been split",
  transferUpdates: "Transfer updates (sent, failed or reversed)",
  accountUpdates: "Account and security updates",
};
const CHANNEL_TABS = [
  { id: "push", label: "Push Notifications" },
  { id: "sms", label: "SMS Alerts" },
  { id: "email", label: "Email Notifications" },
] as const;
/** Shorter tab labels for phones (switch names keep the full channel name). */
const CHANNEL_TABS_SHORT = [
  { id: "push", label: "Push" },
  { id: "sms", label: "SMS" },
  { id: "email", label: "Email" },
] as const;

function Notifications({ initial }: { initial: NotificationPrefs | null }) {
  const qc = useQueryClient();
  const [channel, setChannel] = useState<keyof NotificationPrefs>("push");
  const narrow = useNarrow();
  // The profile may not embed preferences; read them directly then.
  const prefsQ = useQuery({
    queryKey: qk.prefs,
    queryFn: api.users.prefs,
    enabled: !initial,
    select: normalisePrefs,
  });
  const [local, setLocal] = useState<NotificationPrefs | null>(null);
  const prefs = local ?? initial ?? prefsQ.data ?? null;
  const m = useSafeMutation(
    (
      {
        ch,
        key: k,
        value,
      }: {
        ch: keyof NotificationPrefs;
        key: keyof NotificationChannelPrefs;
        value: boolean;
        before: NotificationPrefs;
      },
      idem,
    ) => api.users.updatePrefs({ [ch]: { [k]: value } }, idem),
    {
      onSuccess: () => qc.invalidateQueries({ queryKey: qk.profile }),
      // Put the switch back if the save failed.
      onError: (e, v) => {
        setLocal(v.before);
        toast.error(
          e instanceof ApiError ? e.message : "Couldn't save that setting",
        );
      },
    },
  );
  const blank = Object.fromEntries(
    CHANNELS.map((c) => [
      c,
      Object.fromEntries(PREF_KEYS.map((k) => [k, false])),
    ]),
  ) as NotificationPrefs;
  const current = prefs ?? blank;

  return (
    <Section title="Notifications" id="notif-title">
      <div className="flex flex-col gap-2">
        <div className="w-full sm:w-auto sm:self-start [&_[role=tab]]:px-2 [&_[role=tab]]:text-[13px] sm:[&_[role=tab]]:px-3 sm:[&_[role=tab]]:text-base">
          <Tabs
            tone="brand"
            label="Notification channel"
            value={channel}
            options={narrow ? [...CHANNEL_TABS_SHORT] : [...CHANNEL_TABS]}
            onChange={setChannel}
          />
        </div>
        {channel !== "email" && (
          <p className="text-sm text-muted">
            Only email is sent today. Your push and SMS choices are saved for
            when those channels launch.
          </p>
        )}
      </div>
      {!prefs && initial === null && prefsQ.isPending ? (
        <Skeleton className="mt-5 h-40 w-full" />
      ) : (
        <ul className="mt-5 flex flex-col gap-5" aria-live="polite">
          {PREF_KEYS.map((k) => (
            <li key={k} className="flex items-center justify-between gap-4">
              <span
                className="text-base text-ink sm:text-lg"
                id={`pref-${channel}-${k}`}
              >
                {PREF_LABELS[k]}
              </span>
              <Switch
                label={`${CHANNEL_TABS.find((t) => t.id === channel)?.label}: ${PREF_LABELS[k]}`}
                checked={current[channel][k]}
                onCheckedChange={(value) => {
                  const before = current;
                  setLocal({
                    ...current,
                    [channel]: { ...current[channel], [k]: value },
                  });
                  m.mutate({ ch: channel, key: k, value, before });
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Security({ p, onChanged }: { p: Profile; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const updated = dottedDate(p.passwordUpdatedAt);
  return (
    <Section title="Security" id="security-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg text-ink">Password</p>
          {updated && (
            <p className="mt-1 text-base text-[#7c7c7c]">
              Last updated {updated}
            </p>
          )}
        </div>
        <Button
          variant="secondary"
          size="lg"
          className="h-12 border-brand-500 font-normal text-brand-700 hover:bg-brand-50"
          onClick={() => setOpen(true)}
        >
          Change password
        </Button>
      </div>
      <ChangePasswordModal
        open={open}
        onOpenChange={setOpen}
        onChanged={onChanged}
      />
    </Section>
  );
}

/** True below 640px (client only), for the short notification tab labels. */
function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(max-width: 639px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );
}
