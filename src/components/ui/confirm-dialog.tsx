"use client";

import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "./button";
import { FormError } from "./feedback";

/** Small confirm dialog in the "Sign out of Paysplit?" style (title, text, divider, two buttons). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  busy,
  error,
  danger,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  error?: unknown;
  danger?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white shadow-[0_20px_40px_rgba(16,24,40,0.12)] focus:outline-none">
          <div className="border-b border-[#e9e9e9] px-6 pt-6 pb-5">
            <Dialog.Title className="font-display text-lg font-semibold text-[#101828]">{title}</Dialog.Title>
            <Dialog.Description className="mt-1 font-display text-[15px] leading-6 text-[#475467]">{description}</Dialog.Description>
            {error ? (
              <div className="mt-3">
                <FormError error={error} />
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-3 px-6 py-6">
            <Dialog.Close asChild>
              <Button variant="secondary" size="lg" className="font-normal">
                Cancel
              </Button>
            </Dialog.Close>
            <Button size="lg" className={danger ? "bg-[#d92d20] font-normal hover:bg-[#b42318]" : "font-normal"} loading={busy} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
