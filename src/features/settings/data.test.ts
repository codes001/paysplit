import { describe, expect, it } from "vitest";
import { dottedDate, monthYear, normalisePrefs, normaliseProfile, splitPhone } from "./data";

describe("normaliseProfile", () => {
  it("reads the nested shape", () => {
    const p = normaliseProfile({
      user: { firstName: "Paul", lastName: "Clarke", email: "p@x.co", phoneNumber: "+2348034567890", profileImageUrl: "https://img" },
      accountId: "USER0842196",
      memberSince: "2024-01-10T10:00:00Z",
      tier: "Tier 2",
      accountDetails: { accountNumber: "1029384756", accountName: "Paul Clarke", bankName: "Providus Bank / PaySplit" },
      income: { employerName: "Talent Nation", monthlyAmount: 85_000_000, paydayDay: 28 },
      notificationPreferences: { email: { salaryReceived: true } },
    });
    expect(p).toMatchObject({ firstName: "Paul", tier: "2", accountId: "USER0842196", image: "https://img", account: { number: "1029384756" }, income: { paydayDay: 28 } });
    expect(p.prefs?.email.salaryReceived).toBe(true);
    expect(p.prefs?.push.salaryReceived).toBe(false);
  });
  it("falls back to the signed-in user and drops bad income", () => {
    const p = normaliseProfile({ income: { monthlyAmount: "abc", paydayDay: 40 } }, { user: { firstName: "Ada", lastName: "L", email: "a@x.co", tier: 1 } });
    expect(p).toMatchObject({ firstName: "Ada", tier: "1", income: null, prefs: null, accountId: null });
  });
  it("never throws on junk", () => {
    expect(normaliseProfile(null).firstName).toBe("");
    expect(normaliseProfile("x").account).toEqual({ number: null, name: null, bank: null });
  });
});

describe("helpers", () => {
  it("normalises prefs only when there are real toggles", () => {
    expect(normalisePrefs({})).toBeNull();
    expect(normalisePrefs({ sms: { splitCompleted: true } })?.sms.splitCompleted).toBe(true);
  });
  it("formats dates", () => {
    expect(monthYear("2024-01-10T10:00:00Z")).toBe("January 2024");
    expect(dottedDate("2024-04-24T10:00:00Z")).toBe("24.04.2024");
    expect(dottedDate(null)).toBeNull();
  });
  it("splits phone numbers by known dial codes", () => {
    expect(splitPhone("+2348034567890", ["+234", "+1"])).toEqual({ dial: "+234", local: "8034567890" });
    expect(splitPhone("+13455674567", ["+234", "+1"])).toEqual({ dial: "+1", local: "3455674567" });
    expect(splitPhone(null, ["+234"])).toEqual({ dial: null, local: "" });
  });
});
