"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { RadioCard, SegmentedControl } from "@/components/ui/choice";
import { FormError, RateLimitNotice } from "@/components/ui/feedback";
import { FileDrop } from "@/components/ui/file-drop";
import { ApiError } from "@/lib/api/client";
import { kyc } from "@/lib/api/endpoints";
import type { DocumentType, IdentityMethod } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { StepHeading } from "./kyc-shell";
import type { Region } from "./kyc-state";

/**
 * Step 2 — Identity Verification.
 *  - Nigeria (Figma kyc-2): BVN or NIN, 11 digits → POST /kyc/identity/nigeria
 *  - International (Figma kyc-4): passport or driver's licence image → POST /kyc/identity/international
 * The region defaults to the country chosen in step 1. Both cards stay selectable
 * (as designed); picking the other one shows why it won't work for this account.
 */
export function IdentityStep({
  region: allowedRegion,
  attemptsLeft,
  onDone,
}: {
  /** null when the country is unknown: both regions are selectable */
  region: Region | null;
  attemptsLeft?: number;
  onDone: (summary: string) => void;
}) {
  const [region, setRegion] = useState<Region>(allowedRegion ?? "nigeria");
  const name = useId();

  return (
    <div className="flex flex-1 flex-col">
      <StepHeading title="Select Verification Region" subtitle="Provide government identification credentials corresponding to your country." />

      <div role="radiogroup" aria-label="Verification region" className="flex flex-col gap-4 sm:flex-row">
        <RadioCard
          name={name}
          checked={region === "nigeria"}
          onChange={() => setRegion("nigeria")}
          title="Nigeria Identity"
          description="BVN + NIN"
        />
        <RadioCard
          name={name}
          checked={region === "international"}
          onChange={() => setRegion("international")}
          title="International ID"
          description="Passport / Driver's License"
        />
      </div>

      {allowedRegion && region !== allowedRegion && (
        <p className="mt-3 text-sm text-warning" role="status">
          {allowedRegion === "nigeria"
            ? "Your country is set to Nigeria, so verify with your BVN or NIN. To use a passport, change your country in the previous step."
            : "Nigerian BVN/NIN verification is only for accounts in Nigeria. Use your passport or driver's licence, or change your country in the previous step."}
        </p>
      )}

      {typeof attemptsLeft === "number" && attemptsLeft <= 2 && (
        <p className="mt-4 text-sm text-warning" role="status">
          {attemptsLeft === 0 ? "No verification attempts left today." : `${attemptsLeft} verification attempt${attemptsLeft === 1 ? "" : "s"} left today.`}
        </p>
      )}

      {region === "nigeria" ? <NigeriaForm onDone={onDone} /> : <InternationalForm onDone={onDone} />}
    </div>
  );
}

const ID_HELP: Record<IdentityMethod, string> = {
  bvn: "Dial *565*0# on your registered mobile number to check BVN.",
  nin: "Dial *346# on your registered mobile number to check your NIN.",
};

/**
 * The API verifies through Dojah's sandbox, which only recognises published test
 * numbers — real BVNs/NINs come back "not found". Shown to testers unless
 * NEXT_PUBLIC_SANDBOX=false (set that in production).
 */
const SANDBOX = process.env.NEXT_PUBLIC_SANDBOX !== "false";
const SANDBOX_IDS: Record<IdentityMethod, string> = { bvn: "22222222222", nin: "70123456789" };

function SandboxHint({ method, onUse }: { method: IdentityMethod; onUse: (id: string) => void }) {
  if (!SANDBOX) return null;
  const id = SANDBOX_IDS[method];
  return (
    <p className="rounded-[12px] bg-brand-50 px-3.5 py-3 text-sm text-brand-850" role="note">
      <strong className="font-semibold">Testing on the sandbox?</strong> Real {method.toUpperCase()}s aren&apos;t on record there.
      Use the provider&apos;s test {method.toUpperCase()}{" "}
      <button type="button" onClick={() => onUse(id)} className="font-mono font-semibold underline underline-offset-2">
        {id}
      </button>
      .
    </p>
  );
}

const SECURITY_NOTE =
  "Your identifier is strictly encrypted and transmitted via secure TLS to the approved verification provider. It is never logged in plaintext.";

function identityErrorMessage(err: unknown, label: string): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  const code = err.code.toUpperCase();
  if (err.status === 503) return "The verification provider is unavailable right now. Please try again in a few minutes.";
  if (err.status === 429 && code !== "RATE_LIMITED") {
    return "You've reached the verification attempt limit. Please try again in about 3 hours.";
  }
  if (code.includes("MISMATCH")) return `The name on this ${label} doesn't match the name on your PaySplit account.`;
  if (code.includes("NOT_FOUND")) return `We couldn't find a record for that ${label}. Check the number and try again.`;
  if (code.includes("INVALID") && code.includes("DOC")) return "We couldn't read that document. Upload a clear, uncropped photo of the whole page.";
  return undefined;
}

function NigeriaForm({ onDone }: { onDone: (summary: string) => void }) {
  const [method, setMethod] = useState<IdentityMethod>("bvn");
  const [idNumber, setIdNumber] = useState("");
  const [touched, setTouched] = useState(false);
  const inputId = useId();
  const label = method.toUpperCase();
  const localError = touched && !/^\d{11}$/.test(idNumber) ? `Enter your 11-digit ${label}` : null;

  const m = useSafeMutation((v: { method: IdentityMethod; idNumber: string }, key) => kyc.nigeria(v, key), {
    onSuccess: () => onDone(method === "bvn" ? "BVN" : "NIN"),
  });
  const friendly = identityErrorMessage(m.error, label);
  const notFound = m.error instanceof ApiError && m.error.code.toUpperCase().includes("NOT_FOUND");

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (/^\d{11}$/.test(idNumber)) m.mutate({ method, idNumber });
      }}
    >
      <div className="mt-6 flex flex-col gap-3 lg:mt-[26px]">
        <span id={`${inputId}-method`} className="text-sm font-medium text-label">
          Select Identity Verification Method <span aria-hidden className="text-danger">*</span>
        </span>
        <SegmentedControl
          label="Identity verification method"
          value={method}
          onChange={(v) => {
            setMethod(v);
            m.reset();
          }}
          options={[
            { value: "bvn", label: "Bank Verification Number (BVN)", short: "BVN" },
            { value: "nin", label: "National ID (NIN)", short: "NIN" },
          ]}
          className="self-start"
        />
        <label htmlFor={inputId} className="sr-only">
          {method === "bvn" ? "Bank Verification Number" : "National Identification Number"}
        </label>
        <input
          id={inputId}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          maxLength={11}
          placeholder="e.g,. 22234918239"
          value={idNumber}
          onChange={(e) => setIdNumber(e.target.value.replace(/\D/g, "").slice(0, 11))}
          onBlur={() => setTouched(true)}
          aria-invalid={localError || friendly ? true : undefined}
          aria-describedby={`${inputId}-help${localError || friendly ? ` ${inputId}-error` : ""}`}
          className={cn(
            "h-[60px] w-full rounded-[12px] border border-field bg-white px-3.5 text-base tracking-wide text-ink shadow-[var(--shadow-xs)] placeholder:tracking-normal placeholder:text-placeholder focus:border-brand-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100",
            (localError || friendly) && "border-danger",
          )}
        />
        {(localError || friendly) && (
          <p id={`${inputId}-error`} role="alert" className="text-sm text-danger">
            {localError ?? friendly}
          </p>
        )}
        <p id={`${inputId}-help`} className="text-sm text-muted">
          {ID_HELP[method]} {SECURITY_NOTE}
        </p>
        {notFound && (
          <SandboxHint
            method={method}
            onUse={(id) => {
              setIdNumber(id);
              m.reset();
            }}
          />
        )}
        <RateLimitNotice secondsLeft={m.secondsLeft} />
        {!friendly && <FormError error={m.error} />}
      </div>

      <Button type="submit" size="lg" className="mt-10 w-full lg:mt-auto" loading={m.isPending} disabled={m.locked}>
        Verify {label}
      </Button>
    </form>
  );
}

function InternationalForm({ onDone }: { onDone: (summary: string) => void }) {
  const [documentType, setDocumentType] = useState<DocumentType>("passport");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [touched, setTouched] = useState(false);

  const m = useSafeMutation((form: FormData, key) => kyc.international(form, key), {
    onSuccess: () => onDone(documentType === "passport" ? "passport" : "driver's licence"),
  });
  const friendly = identityErrorMessage(m.error, "document");

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!front) return;
        const form = new FormData();
        form.set("documentType", documentType);
        form.set("front", front);
        if (back && documentType === "drivers_license") form.set("back", back);
        m.mutate(form);
      }}
    >
      <div className="mt-6 flex flex-col gap-3 lg:mt-[26px]">
        <span className="text-sm font-medium text-label">
          Select Identity Verification Method <span aria-hidden className="text-danger">*</span>
        </span>
        <SegmentedControl
          label="Document type"
          value={documentType}
          onChange={(v) => {
            setDocumentType(v);
            m.reset();
          }}
          options={[
            { value: "passport", label: "Passport" },
            { value: "drivers_license", label: "Driver's License" },
          ]}
          className="self-start"
        />
        <FileDrop
          label={documentType === "passport" ? "Passport photo page" : "Front of driver's licence"}
          file={front}
          onFile={setFront}
          error={touched && !front ? "Upload a photo of your document." : friendly}
          disabled={m.isPending}
        />
        {documentType === "drivers_license" && (
          <>
            <span className="mt-1 text-sm text-muted">Back of licence (optional)</span>
            <FileDrop label="Back of driver's licence (optional)" file={back} onFile={setBack} disabled={m.isPending} />
          </>
        )}
        <RateLimitNotice secondsLeft={m.secondsLeft} />
        {!friendly && <FormError error={m.error} />}
      </div>

      <Button type="submit" size="lg" className="mt-10 w-full lg:mt-auto" loading={m.isPending} disabled={m.locked}>
        Submit for verification
      </Button>
    </form>
  );
}
