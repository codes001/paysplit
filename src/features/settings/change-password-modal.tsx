"use client";

import { Check, Circle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FancyModal, ModalForm } from "@/components/ui/fancy-modal";
import { FormError, RetryCountdown } from "@/components/ui/feedback";
import { Field, PasswordInput } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { useSafeMutation } from "@/lib/use-safe-mutation";
import { PASSWORD_RULES } from "@/lib/validation";

/**
 * Change password (not in Figma; same modal style). The API signs out other
 * sessions and returns a new token, which the BFF swaps into the cookie.
 */
export function ChangePasswordModal({
  open,
  onOpenChange,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onChanged: () => void;
}) {
  return (
    <FancyModal
      open={open}
      onOpenChange={onOpenChange}
      title="Change Password"
      description="You'll stay signed in here; other devices will be signed out."
      className="max-w-[560px]"
    >
      {open && (
        <Form onClose={() => onOpenChange(false)} onChanged={onChanged} />
      )}
    </FancyModal>
  );
}

type Body = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

function Form({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  onChanged: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const m = useSafeMutation((b: Body, key) => api.auth.changePassword(b, key), {
    onSuccess: () => {
      toast.success("Password changed. Other devices have been signed out.");
      onChanged();
      onClose();
    },
  });
  const code = m.error instanceof ApiError ? m.error.code : "";
  const rulesOk = PASSWORD_RULES.every((r) => r.test(next));
  const errors = {
    current:
      (touched && !current ? "Enter your current password" : undefined) ??
      (code === "INVALID_CURRENT_PASSWORD"
        ? (m.error as ApiError).message
        : undefined),
    next:
      (touched && !rulesOk
        ? "Your new password doesn't meet all the requirements"
        : undefined) ??
      (code === "PASSWORD_UNCHANGED"
        ? (m.error as ApiError).message
        : undefined),
    confirm: touched && confirm !== next ? "Passwords don't match" : undefined,
  };
  const fieldLevel =
    code === "INVALID_CURRENT_PASSWORD" || code === "PASSWORD_UNCHANGED";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!current || !rulesOk || confirm !== next) return;
    m.mutate({
      currentPassword: current,
      newPassword: next,
      confirmPassword: confirm,
    });
  };

  return (
    <ModalForm
      onSubmit={submit}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="font-normal"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="lg"
            className="font-normal"
            loading={m.isPending}
            disabled={m.locked}
          >
            Change Password
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <RetryCountdown secondsLeft={m.secondsLeft} />
        {!fieldLevel && <FormError error={m.error} />}
        <Field label="Current password" error={errors.current}>
          <PasswordInput
            fieldSize="lg"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="New password" error={errors.next}>
          <PasswordInput
            fieldSize="lg"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <ul
          className="grid gap-1.5 text-sm sm:grid-cols-2"
          aria-label="Password requirements"
        >
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(next);
            return (
              <li
                key={r.id}
                className={cn(
                  "flex items-center gap-2",
                  ok ? "text-success" : "text-muted",
                )}
              >
                {ok ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Circle className="size-3.5" aria-hidden />
                )}
                {r.label}
                <span className="sr-only">{ok ? "(met)" : "(not met)"}</span>
              </li>
            );
          })}
        </ul>
        <Field label="Confirm new password" error={errors.confirm}>
          <PasswordInput
            fieldSize="lg"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
      </div>
    </ModalForm>
  );
}
