"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { FormError, RateLimitNotice } from "@/components/ui/feedback";
import { ApiError } from "@/lib/api/client";
import { kyc } from "@/lib/api/endpoints";
import type { CountryCode, KycCountry } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { StepHeading } from "./kyc-shell";
import { phoneError, toE164 } from "./kyc-state";

/** Step 1 — Profile Basics (Figma kyc-1): country + mobile number. PUT /kyc/profile */
export function ProfileStep({
  countries,
  initialCountry,
  initialPhone,
  onDone,
}: {
  countries: KycCountry[];
  initialCountry?: CountryCode | null;
  initialPhone?: string | null;
  onDone: (country: KycCountry) => void;
}) {
  const [code, setCode] = useState<CountryCode>(initialCountry ?? "NG");
  const country = countries.find((c) => c.code === code) ?? countries[0];
  const [phone, setPhone] = useState(() =>
    stripDial(initialPhone ?? "", country?.dialCode),
  );
  const [touched, setTouched] = useState(false);
  const phoneId = useId();
  const localError = touched ? phoneError(code, phone) : null;

  const m = useSafeMutation(
    (v: { countryCode: CountryCode; phoneNumber: string }, key) =>
      kyc.profile(v, key),
    { onSuccess: () => country && onDone(country) },
  );
  const apiPhoneError =
    m.error instanceof ApiError && m.error.status === 400
      ? m.error.message
      : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!country || phoneError(code, phone)) return;
    m.mutate({
      countryCode: code,
      phoneNumber: toE164(country.dialCode, phone),
    });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <StepHeading
        title="Profile Basics"
        subtitle="Select your operating region and default currency for salary processing."
      />

      <div className="flex flex-col gap-6">
        <RateLimitNotice secondsLeft={m.secondsLeft} />
        {!apiPhoneError && <FormError error={m.error} />}

        <Field label="Country">
          <Select
            fieldSize="lg"
            value={code}
            onChange={(e) => setCode(e.target.value as CountryCode)}
            autoComplete="country"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={phoneId} className="text-sm font-medium text-label">
            Mobile Phone Number
          </label>
          <div
            className={cn(
              "flex h-[60px] overflow-hidden rounded-[12px] border border-field bg-white shadow-[var(--shadow-xs)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100",
              (localError || apiPhoneError) && "border-danger",
            )}
          >
            {/* Dial code follows the selected country (Figma shows it as a dropdown) */}
            <div className="relative flex shrink-0 border-r border-field">
              <select
                aria-label="Country dialling code"
                value={code}
                onChange={(e) => setCode(e.target.value as CountryCode)}
                className="appearance-none bg-transparent pl-3.5 pr-10 text-base text-gray-700 focus:outline-none"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.dialCode}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-gray-800"
                aria-hidden
              />
            </div>
            <input
              id={phoneId}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={code === "NG" ? "803 456 7890" : "Mobile number"}
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/[^\d\s-]/g, "").slice(0, 16))
              }
              onBlur={() => setTouched(true)}
              aria-invalid={localError || apiPhoneError ? true : undefined}
              aria-describedby={
                localError || apiPhoneError ? `${phoneId}-error` : undefined
              }
              className="min-w-0 flex-1 bg-transparent px-3.5 text-base text-ink outline-none placeholder:text-placeholder"
            />
          </div>
          {(localError || apiPhoneError) && (
            <p
              id={`${phoneId}-error`}
              role="alert"
              className="text-sm text-danger"
            >
              {localError ?? apiPhoneError}
            </p>
          )}
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="mt-10 w-full lg:mt-auto"
        loading={m.isPending}
        disabled={m.locked || !country}
      >
        Continue
      </Button>
    </form>
  );
}

function stripDial(phone: string, dial?: string) {
  return dial && phone.startsWith(dial) ? phone.slice(dial.length) : phone;
}
