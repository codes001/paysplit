"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Check, Circle } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, PasswordInput } from "@/components/ui/field";
import { FormError } from "@/components/ui/feedback";
import { OtpInput } from "@/components/ui/otp-input";
import { ApiError } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import type { AuthResult } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { PASSWORD_RULES, emailSchema, nameSchema, passwordSchema } from "@/lib/validation";

/* ----------------------------------------------------------------------------
 * Login
 * ------------------------------------------------------------------------- */

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
  rememberMe: z.boolean(),
});

export function LoginForm({
  onSuccess,
  onSetupIncomplete,
  onForgot,
  onSignup,
}: {
  onSuccess: (r: AuthResult) => void;
  onSetupIncomplete: (email: string) => void;
  onForgot: () => void;
  onSignup: () => void;
}) {
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", rememberMe: false } });
  const m = useMutation({
    mutationFn: auth.login,
    onSuccess,
    onError: (e, vars) => {
      if (e instanceof ApiError && e.code === "ACCOUNT_SETUP_INCOMPLETE") onSetupIncomplete(vars.email);
    },
  });
  const { errors } = form.formState;

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => m.mutate(v))} className="flex flex-col gap-5">
      <FormError error={m.error instanceof ApiError && m.error.code !== "ACCOUNT_SETUP_INCOMPLETE" ? m.error : null} />
      <Field label="Email" error={errors.email?.message}>
        <Input fieldSize="lg" type="email" autoComplete="email" placeholder="Enter your email" {...form.register("email")} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <PasswordInput fieldSize="lg" autoComplete="current-password" placeholder="••••••" {...form.register("password")} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Checkbox label="Remember for 30 days" className="whitespace-nowrap" {...form.register("rememberMe")} />
        <Button type="button" variant="link" size="sm" onClick={onForgot}>
          Forgot password
        </Button>
      </div>
      <div className="-mx-6 mt-2 border-t border-gray-100 px-6 pt-6">
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          Confirm
        </Button>
        <p className="mt-3 text-center text-base text-gray-700">
          Don&apos;t have an account?{" "}
          <button type="button" onClick={onSignup} className="font-semibold text-brand-700 underline">
            Create one
          </button>
        </p>
      </div>
    </form>
  );
}

/* ----------------------------------------------------------------------------
 * Signup (step 1: names + email → code is emailed)
 * ------------------------------------------------------------------------- */

const signupSchema = z.object({
  firstName: nameSchema("first name"),
  lastName: nameSchema("last name"),
  email: emailSchema,
});

export function SignupForm({ onSuccess, onLogin }: { onSuccess: (email: string) => void; onLogin: () => void }) {
  const form = useForm({ resolver: zodResolver(signupSchema), defaultValues: { firstName: "", lastName: "", email: "" } });
  const m = useMutation({ mutationFn: auth.signup, onSuccess: (_, v) => onSuccess(v.email) });
  const { errors } = form.formState;
  const exists = m.error instanceof ApiError && m.error.status === 409;

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => m.mutate(v))} className="flex flex-col gap-4">
      {exists ? (
        <div role="alert" className="rounded-[12px] bg-brand-50 px-3.5 py-3 text-sm text-brand-850">
          An account with this email already exists.{" "}
          <button type="button" onClick={onLogin} className="font-semibold underline">
            Log in instead
          </button>
        </div>
      ) : (
        <FormError error={m.error} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First Name" error={errors.firstName?.message}>
          <Input fieldSize="lg" autoComplete="given-name" placeholder="Enter first name" {...form.register("firstName")} />
        </Field>
        <Field label="Last Name" error={errors.lastName?.message}>
          <Input fieldSize="lg" autoComplete="family-name" placeholder="Enter last name" {...form.register("lastName")} />
        </Field>
      </div>
      <Field label="Email" error={errors.email?.message}>
        <Input fieldSize="lg" type="email" autoComplete="email" placeholder="Enter your email" {...form.register("email")} />
      </Field>
      <div className="-mx-6 mt-3 border-t border-gray-100 px-6 pt-6">
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          Confirm
        </Button>
        <p className="mt-3 text-center text-base text-gray-700">
          Already have an account?{" "}
          <button type="button" onClick={onLogin} className="font-semibold text-brand-700 underline">
            Sign in
          </button>
        </p>
      </div>
    </form>
  );
}

/* ----------------------------------------------------------------------------
 * Email code (used for signup verification and password reset)
 * ------------------------------------------------------------------------- */

function useCountdown(initial: number) {
  const [left, setLeft] = useState(initial);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft] as const;
}

export function CodeForm({
  email,
  submitLabel,
  verify,
  resend,
  onSuccess,
}: {
  email: string;
  submitLabel: string;
  verify: (code: string) => Promise<unknown>;
  resend: () => Promise<{ resendAvailableInSeconds?: number } | unknown>;
  onSuccess: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const [left, setLeft] = useCountdown(60);
  const hintId = useId();
  const m = useMutation({ mutationFn: verify, onSuccess: () => onSuccess(code) });
  const r = useMutation({
    mutationFn: resend,
    onSuccess: (res) => {
      setCode("");
      m.reset();
      const s = (res as { resendAvailableInSeconds?: number })?.resendAvailableInSeconds;
      setLeft(typeof s === "number" ? s : 60);
    },
  });
  const incomplete = code.length < 6;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!incomplete) m.mutate(code);
      }}
      className="flex flex-col gap-4"
    >
      <FormError error={m.error ?? r.error} />
      <OtpInput value={code} onChange={setCode} invalid={(touched && incomplete) || !!m.error} describedBy={hintId} />
      <p id={hintId} className="text-center text-sm text-muted" aria-live="polite">
        {touched && incomplete ? (
          <span className="text-danger">Enter all 6 digits of the code.</span>
        ) : left > 0 ? (
          <>You can request a new code in {left}s.</>
        ) : (
          <>
            Didn&apos;t get a code?{" "}
            <button type="button" className="underline" onClick={() => r.mutate()} disabled={r.isPending}>
              {r.isPending ? "Sending…" : "Click to resend"}
            </button>
            .
          </>
        )}
      </p>
      <p className="sr-only">Code sent to {email}</p>
      <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
        {submitLabel}
      </Button>
    </form>
  );
}

/* ----------------------------------------------------------------------------
 * Password (set after signup, or reset)
 * ------------------------------------------------------------------------- */

const pwSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string().min(1, "Confirm your password") })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords don't match" });

export function PasswordForm({
  submitLabel,
  submit,
  onSuccess,
}: {
  submitLabel: string;
  submit: (v: { password: string; confirmPassword: string }) => Promise<AuthResult | unknown>;
  onSuccess: (r: AuthResult | unknown) => void;
}) {
  const form = useForm({ resolver: zodResolver(pwSchema), defaultValues: { password: "", confirmPassword: "" } });
  const m = useMutation({ mutationFn: submit, onSuccess });
  const pw = useWatch({ control: form.control, name: "password" });
  const { errors } = form.formState;
  const rulesId = useId();

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => m.mutate(v))} className="flex flex-col gap-4">
      <FormError error={m.error} />
      <Field label="Password" error={errors.password?.message} hint={<span id={rulesId}>Must meet all the requirements below.</span>}>
        <PasswordInput fieldSize="lg" autoComplete="new-password" {...form.register("password")} />
      </Field>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2" aria-label="Password requirements">
        {PASSWORD_RULES.map((r) => {
          const ok = r.test(pw ?? "");
          return (
            <li key={r.id} className={cn("flex items-center gap-2", ok ? "text-success" : "text-muted")}>
              {ok ? <Check className="size-4" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
              {r.label}
              <span className="sr-only">{ok ? "(met)" : "(not met)"}</span>
            </li>
          );
        })}
      </ul>
      <Field label="Confirm password" error={errors.confirmPassword?.message}>
        <PasswordInput fieldSize="lg" autoComplete="new-password" {...form.register("confirmPassword")} />
      </Field>
      <Button type="submit" size="lg" className="mt-2 w-full" loading={m.isPending}>
        {submitLabel}
      </Button>
    </form>
  );
}

/* ----------------------------------------------------------------------------
 * Forgot password — email entry
 * ------------------------------------------------------------------------- */

export function ForgotForm({ onSuccess, onBack }: { onSuccess: (email: string) => void; onBack: () => void }) {
  const form = useForm({ resolver: zodResolver(z.object({ email: emailSchema })), defaultValues: { email: "" } });
  const m = useMutation({ mutationFn: (v: { email: string }) => auth.forgot(v.email), onSuccess: (_, v) => onSuccess(v.email) });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => m.mutate(v))} className="flex flex-col gap-4">
      <FormError error={m.error} />
      <Field label="Email" error={form.formState.errors.email?.message}>
        <Input fieldSize="lg" type="email" autoComplete="email" placeholder="Enter your email" {...form.register("email")} />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
        Send reset code
      </Button>
      <Button type="button" variant="link" onClick={onBack} className="self-center">
        Back to log in
      </Button>
    </form>
  );
}
