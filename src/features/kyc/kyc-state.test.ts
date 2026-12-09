import { describe, expect, it } from "vitest";
import { attemptsLeft, phoneError, regionFor, resumeView, toE164 } from "./kyc-state";

describe("resumeView", () => {
  it("starts at profile with no status", () => expect(resumeView(undefined)).toBe("profile"));
  it.each([
    ["profile", "profile"],
    ["IDENTITY", "identity"],
    ["identity-verification", "identity"],
    ["biometric liveness", "liveness"],
    ["complete", "approved"],
    ["something-new", "profile"],
  ])("maps currentStep %s → %s", (raw, view) => expect(resumeView({ status: "in_progress", currentStep: raw })).toBe(view));
  it("treats overall approval as done whatever the step says", () =>
    expect(resumeView({ status: "APPROVED", currentStep: "liveness" })).toBe("approved"));
});

describe("attemptsLeft", () => {
  it("prefers the per-step count", () =>
    expect(attemptsLeft({ status: "", currentStep: "", attemptsRemaining: 9, steps: { identity: { status: "failed", attemptsRemaining: 2 } } }, "identity")).toBe(2));
  it("falls back to the top-level count", () => expect(attemptsLeft({ status: "", currentStep: "", attemptsRemaining: 3 }, "liveness")).toBe(3));
  it("is undefined when unknown", () => expect(attemptsLeft({ status: "", currentStep: "" }, "liveness")).toBeUndefined());
});

describe("phone numbers", () => {
  it("builds E.164 and drops the trunk zero", () => {
    expect(toE164("+234", "0803 456 7890")).toBe("+2348034567890");
    expect(toE164("+234", "803-456-7890")).toBe("+2348034567890");
  });
  it("validates length per country", () => {
    expect(phoneError("NG", "803 456 7890")).toBeNull();
    expect(phoneError("NG", "0803 456 7890")).toBeNull();
    expect(phoneError("NG", "803 456")).toMatch(/10-digit/);
    expect(phoneError("GB", "")).toMatch(/Enter your mobile/);
  });
});

describe("regionFor", () => {
  it("uses the country's region", () => {
    expect(regionFor({ code: "NG", name: "Nigeria", dialCode: "+234", currency: "NGN", region: "nigeria", methods: ["bvn", "nin"] })).toBe("nigeria");
    expect(regionFor({ code: "GB", name: "United Kingdom", dialCode: "+44", currency: "GBP", region: "international", methods: ["passport"] })).toBe("international");
  });
});
