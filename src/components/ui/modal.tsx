"use client";

import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Accessible modal (Radix Dialog): focus trap, Esc to close, focus returns to
 * the trigger, title + description announced. Styled after the Figma modals.
 */
type ModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Centered header (auth modals) vs left-aligned (forms) */
  align?: "center" | "start";
  /** Hide the close button for flows that must not be dismissed mid-way */
  dismissible?: boolean;
};

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  icon,
  children,
  footer,
  className,
  align = "center",
  dismissible = true,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            // Focus the first field rather than the close button.
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
              "[data-autofocus], input:not([type=hidden]):not([disabled]), select, textarea",
            );
            if (first) {
              e.preventDefault();
              first.focus();
            }
          }}
          onInteractOutside={(e) => !dismissible && e.preventDefault()}
          onEscapeKeyDown={(e) => !dismissible && e.preventDefault()}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[540px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-xl)] focus:outline-none",
            className,
          )}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <header
            className={cn(
              "relative flex flex-col gap-4 px-6 pb-5 pt-6",
              align === "center" ? "items-center text-center" : "items-start text-left",
            )}
          >
            {icon}
            <div className="flex w-full flex-col gap-1">
              <Dialog.Title className="text-2xl font-medium leading-7 text-black">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-sm leading-5 text-muted">{description}</Dialog.Description>
              )}
            </div>
            {dismissible && (
              <Dialog.Close
                className="absolute right-4 top-4 grid size-11 place-items-center rounded-lg text-gray-700 hover:bg-gray-50 pop"
                aria-label="Close"
              >
                <X className="size-6" aria-hidden />
              </Dialog.Close>
            )}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
          {footer && <footer className="flex flex-col gap-3 border-t border-gray-100 px-6 py-6">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
