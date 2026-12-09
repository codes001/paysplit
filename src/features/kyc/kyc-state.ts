import type { KycCountry, KycStatus } from "@/lib/api/types";

/**
 * GET /kyc/status returns `currentStep` plus per-step status, but the spec
 * defines no schema. This maps whatever naming the API uses onto the three
 * screens in the design, so the UI can resume where the user left off.
 */

export type KycStep = "profile" | "identity" | "liveness";
export type KycView = KycStep | "approved";

export const STEPS: { id: KycStep; label: string }[] = [
  { id: "profile", label: "Profile Basics" },
  { id: "identity", label: "Identity Verification" },
  { id: "liveness", label: "Biometrics Liveness" },
];

const ALIASES: Record<string, KycView> = {
  profile: "profile",
  profile_basics: "profile",
  basics: "profile",
  identity: "identity",
  identity_verification: "identity",
  id: "identity",
  document: "identity",
  liveness: "liveness",
  biometric_liveness: "liveness",
  biometrics: "liveness",
  selfie: "liveness",
  complete: "approved",
  completed: "approved",
  approved: "approved",
  verified: "approved",
  done: "approved",
};

export function resumeView(status: KycStatus | undefined | null): KycView {
  if (!status) return "profile";
  if (String(status.status ?? "").toLowerCase() === "approved") return "approved";
  const raw = String(status.currentStep ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return ALIASES[raw] ?? "profile";
}

export function stepIndex(view: KycView): number {
  return view === "approved" ? STEPS.length : STEPS.findIndex((s) => s.id === view);
}

/** Attempts left for a step, if the API reports it (per-step or top-level). */
export function attemptsLeft(status: KycStatus | undefined | null, step: KycStep): number | undefined {
  const per = status?.steps?.[step]?.attemptsRemaining;
  if (typeof per === "number") return per;
  return typeof status?.attemptsRemaining === "number" ? status.attemptsRemaining : undefined;
}

export type Region = "nigeria" | "international";

export function regionFor(country: KycCountry | undefined): Region {
  return country?.region === "international" ? "international" : "nigeria";
}

/** "0803 456 7890" with +234 → "+2348034567890". Drops a trunk 0 after the dial code. */
export function toE164(dialCode: string, local: string): string {
  const digits = local.replace(/\D/g, "").replace(/^0+/, "");
  return `${dialCode}${digits}`;
}

/** Local-number length rules for the supported countries (digits after the dial code). */
export const PHONE_DIGITS: Record<string, [number, number]> = {
  NG: [10, 10],
  GH: [9, 9],
  KE: [9, 9],
  ZA: [9, 9],
  GB: [10, 10],
  US: [10, 10],
};

export function phoneError(countryCode: string, local: string): string | null {
  const digits = local.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return "Enter your mobile phone number";
  const [min, max] = PHONE_DIGITS[countryCode] ?? [6, 15];
  if (digits.length < min || digits.length > max) {
    return min === max ? `Enter a ${min}-digit number (without the country code)` : `Enter ${min}–${max} digits`;
  }
  return null;
}
