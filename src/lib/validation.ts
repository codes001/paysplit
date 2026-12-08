import { z } from "zod";

/** Password policy from the API spec: 8+ chars with upper, lower, digit and special. */
export const PASSWORD_RULES = [
  { id: "len", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "One lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "digit", label: "One number", test: (p: string) => /\d/.test(p) },
  { id: "special", label: "One special character", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

export const passwordSchema = z
  .string()
  .refine((p) => PASSWORD_RULES.every((r) => r.test(p)), "Password doesn't meet all the requirements");

export const emailSchema = z.string().trim().min(1, "Enter your email").pipe(z.email("Enter a valid email address"));

export const nameSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter your ${label}`)
    .max(50, `${label[0].toUpperCase()}${label.slice(1)} is too long`)
    .regex(/^[\p{L}][\p{L}' -]*$/u, `Use letters only for your ${label}`);

/** Only allow same-site relative redirects (prevents open-redirect via ?next=). */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
