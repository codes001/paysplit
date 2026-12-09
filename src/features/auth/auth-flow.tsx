"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { BrandLoader } from "@/components/brand/brand-loader";
import { CelebrationBadge } from "@/components/brand/celebration-badge";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { auth } from "@/lib/api/endpoints";
import type { AuthResult } from "@/lib/api/types";
import { qk } from "@/lib/queries";
import { safeNext } from "@/lib/validation";
import {
  CodeForm,
  ForgotForm,
  LoginForm,
  PasswordForm,
  SignupForm,
} from "./auth-forms";
import { AUTH_STEPS, replaceAuth, type AuthStep } from "./auth-url";

/**
 * All auth modals live over the landing page, driven by ?auth=<step> so the
 * route guard can deep-link to login. Email is kept in memory (never in the URL).
 */
export function AuthFlow() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const raw = params.get("auth") as AuthStep | null;
  const step = raw && AUTH_STEPS.includes(raw) ? raw : null;
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  /** Full-screen loader while leaving the landing page for the app. */
  const [leaving, setLeaving] = useState<string | null>(null);
  const leave = (label: string, to: string) => {
    setLeaving(label);
    router.replace(to);
  };

  // Step changes update the URL in place (no server round trip).
  const go = replaceAuth;

  // Steps that need an email we no longer have (e.g. after a refresh) fall back.
  const effective: AuthStep | null =
    (step === "verify" || step === "reset-code" || step === "reset-password") &&
    !email
      ? step === "verify"
        ? "signup"
        : "forgot"
      : step;

  const onAuthed = (r: AuthResult) => {
    qc.setQueryData(qk.me, r);
    leave("Signing you in", next);
  };

  const close = () => go(null);
  const icon = <LogoMark tone="ink" className="size-12" />;

  return (
    <>
      {leaving && <BrandLoader variant="overlay" label={leaving} />}
      <Modal
        open={effective === "login" && !leaving}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Welcome back!"
        description={
          params.get("reason") === "idle"
            ? "You were signed out after 15 minutes of inactivity. Please log in again."
            : "Please enter your details, to log in to your account"
        }
      >
        <LoginForm
          onSuccess={onAuthed}
          onForgot={() => go("forgot")}
          onSignup={() => go("signup")}
          onSetupIncomplete={(e) => {
            setEmail(e);
            toast.info(
              "Please finish setting up your account. We've sent you a new code.",
            );
            auth.resendEmail(e).catch(() => {});
            go("verify");
          }}
        />
      </Modal>

      <Modal
        open={effective === "signup"}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Create an account"
        description="Enter your details to create PaySplit"
      >
        <SignupForm
          onLogin={() => go("login")}
          onSuccess={(e) => {
            setEmail(e);
            go("verify");
          }}
        />
      </Modal>

      <Modal
        open={effective === "verify"}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Please check your email"
        description={
          <>
            We&apos;ve sent a code to{" "}
            <strong className="font-medium text-ink">{email}</strong>
          </>
        }
      >
        <CodeForm
          email={email}
          submitLabel="Verify email"
          verify={(code, key) => auth.verifyEmail({ email, code }, key)}
          resend={(key) => auth.resendEmail(email, key)}
          onSuccess={() => go("password")}
        />
        <Button
          variant="link"
          size="sm"
          className="mx-auto mt-3 flex"
          onClick={() => go("signup")}
        >
          Wrong email? Go back
        </Button>
      </Modal>

      {/* Not in Figma: the API sets the password after email verification. Styled like the other auth modals. */}
      <Modal
        open={effective === "password"}
        onOpenChange={() => {}}
        dismissible={false}
        icon={icon}
        title="Create your password"
        description="Your email is verified. Choose a strong password to secure your account."
      >
        <PasswordForm
          submitLabel="Create account"
          submit={(v, key) => auth.setPassword(v, key)}
          onSuccess={(r) => {
            const res = r as AuthResult;
            qc.setQueryData(qk.me, res);
            setFirstName(res?.user?.firstName ?? "");
            go("welcome");
          }}
        />
      </Modal>

      <Modal
        open={effective === "welcome" && !leaving}
        onOpenChange={(o) =>
          !o && leave("Opening your dashboard", "/dashboard")
        }
        title={`Welcome to PaySplit${firstName ? `, ${firstName}` : ""}`}
        description="Your account and security credentials are confirmed. Let's personalise your profile and set up your salary partitions in under 3 minutes."
        className="max-w-[803px]"
        icon={<CelebrationBadge />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <StepCard
            step={1}
            title="Profile & Identity Verification"
            text="Biometric liveness"
          />
          <StepCard
            step={2}
            title="Setup Checklist"
            text="Income, wallets & rules"
          />
        </div>
        <div className="-mx-6 mt-6 flex flex-col gap-3 border-t border-gray-100 px-6 pt-6 sm:flex-row">
          <Button
            variant="secondary"
            size="lg"
            className="flex-1 font-normal"
            onClick={() => leave("Opening your dashboard", "/dashboard")}
          >
            Go to Dashboard
          </Button>
          <Button
            size="lg"
            className="flex-1"
            onClick={() => leave("Starting verification", "/kyc")}
          >
            Continue to KYC
          </Button>
        </div>
      </Modal>

      <Modal
        open={effective === "forgot"}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Forgot password?"
        description="Enter your email and we'll send you a code to reset it."
      >
        <ForgotForm
          onBack={() => go("login")}
          onSuccess={(e) => {
            setEmail(e);
            go("reset-code");
          }}
        />
      </Modal>

      <Modal
        open={effective === "reset-code"}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Please check your email"
        description={
          <>
            We&apos;ve sent a reset code to{" "}
            <strong className="font-medium text-ink">{email}</strong>
          </>
        }
      >
        <CodeForm
          email={email}
          submitLabel="Continue"
          verify={(code, key) => auth.verifyResetCode({ email, code }, key)}
          resend={(key) => auth.forgot(email, key)}
          onSuccess={() => go("reset-password")}
        />
      </Modal>

      <Modal
        open={effective === "reset-password"}
        onOpenChange={(o) => !o && close()}
        icon={icon}
        title="Set a new password"
        description="Choose a new password for your account."
      >
        <PasswordForm
          submitLabel="Reset password"
          submit={(v, key) =>
            auth.reset({ email, newPassword: v.password }, key)
          }
          onSuccess={() => {
            toast.success(
              "Password reset. Please log in with your new password.",
            );
            go("login");
          }}
        />
      </Modal>
    </>
  );
}

function StepCard({
  step,
  title,
  text,
}: {
  step: number;
  title: string;
  text: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-hairline p-6 text-left">
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#f0f1f5] px-3 py-1 text-xs tracking-[0.3px] text-gray-700">
        <Star className="size-3.5 fill-current" aria-hidden /> Step {step}
      </span>
      <p className="text-lg font-semibold tracking-[0.3px] text-[#121212]">
        {title}
      </p>
      <p className="text-sm text-[#4f4e55]">{text}</p>
    </div>
  );
}
