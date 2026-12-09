"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Modal with the patterned grey header and centred title (design: "Create New
 * Wallet", "Add Recipient/Beneficiary", and the setup modal).
 */
export function FancyModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("input:not([disabled]):not([type=checkbox]), select");
            if (first) {
              e.preventDefault();
              first.focus();
            }
          }}
          onInteractOutside={(e) => e.preventDefault()}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[678px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-xl)] focus:outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]",
            className,
          )}
        >
          <div className="relative shrink-0 bg-[url(/setup/header-bg.webp)] bg-[length:100%_auto] bg-top bg-no-repeat px-12 pt-10 pb-4 text-center sm:pt-[46px]">
            <Dialog.Title className="font-display text-2xl leading-8 font-semibold text-[#101828] sm:text-[28px]">{title}</Dialog.Title>
            {description && <Dialog.Description className="mt-1 font-display text-sm text-muted">{description}</Dialog.Description>}
            <Dialog.Close className="absolute top-5 right-4 grid size-11 place-items-center rounded-lg text-[#5f6b7a] hover:bg-black/5 sm:top-[50px] sm:right-6 pop" aria-label="Close">
              <X className="size-6" aria-hidden />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Scrollable body + pinned footer for a FancyModal form. */
export function ModalForm({ onSubmit, children, footer }: { onSubmit: (e: React.FormEvent) => void; children: ReactNode; footer: ReactNode }) {
  return (
    <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-6 sm:px-6">{children}</div>
      <footer className="shrink-0 border-t border-[#e4e7ec] px-4 py-4 sm:p-6">{footer}</footer>
    </form>
  );
}
