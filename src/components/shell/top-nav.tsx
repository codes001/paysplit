"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Dialog, Popover } from "radix-ui";
import { Bell, Menu, Search, User as UserIcon, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BrandLoader } from "@/components/brand/brand-loader";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { CopyIcon } from "@/components/ui/copy-icon";
import { auth } from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { useMe, useSalaryAccount, useUnreadCount } from "@/lib/queries";
import { OPEN_NOTIFICATIONS, OPEN_PROFILE } from "@/features/dashboard/events";
import { NotificationsPanel } from "./notifications-panel";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transactions", label: "Transactions" },
  { href: "/destinations", label: "Destination" },
  { href: "/split-rules", label: "Split Rules" },
];

// KYC lives under Dashboard in the design's breadcrumb ("Dashboard / Onboarding").
const activeFor = (pathname: string | null) => (href: string) =>
  !!pathname &&
  (pathname === href ||
    pathname.startsWith(`${href}/`) ||
    (href === "/dashboard" && pathname.startsWith("/kyc")));

/**
 * The active-link highlight reads the pathname, which isn't known while
 * prerendering dynamic routes (wallet / beneficiary detail). It sits in a
 * Suspense boundary whose fallback is the same links without a highlight.
 */
function WithPathname({
  children,
}: {
  children: (isActive: (href: string) => boolean) => React.ReactNode;
}) {
  const pathname = usePathname();
  return <>{children(activeFor(pathname))}</>;
}
function Active({
  children,
}: {
  children: (isActive: (href: string) => boolean) => React.ReactNode;
}) {
  return (
    <Suspense fallback={children(() => false)}>
      <WithPathname>{children}</WithPathname>
    </Suspense>
  );
}

export function TopNav() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-white">
      <div className="mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 md:px-9">
        <Link
          href="/dashboard"
          className="shrink-0 rounded-md"
          aria-label="PaySplit dashboard"
        >
          <Logo />
        </Link>

        <nav aria-label="Primary" className="hidden h-full lg:block">
          <ul className="flex h-full items-end">
            <Active>
              {(isActive) =>
                LINKS.map((l) => (
                  <li key={l.href} className="h-full">
                    <Link
                      href={l.href}
                      aria-current={isActive(l.href) ? "page" : undefined}
                      className={cn(
                        "flex h-full items-center border-b-4 px-3 text-sm text-ink transition-colors hover:text-brand-700",
                        isActive(l.href)
                          ? "border-brand-500 font-semibold"
                          : "border-transparent",
                      )}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))
              }
            </Active>
          </ul>
        </nav>

        <div className="flex items-center gap-2 md:gap-3">
          <Link
            href="/transactions?focus=search"
            className="hidden size-10 place-items-center rounded-[12px] border border-hairline hover:bg-gray-50 sm:grid pop"
            aria-label="Search transactions"
          >
            <Search className="size-5" aria-hidden />
          </Link>
          <NotificationsButton />
          <ProfileMenu />
          <button
            className="grid size-10 place-items-center rounded-[12px] border border-hairline lg:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-nav"
          aria-label="Primary"
          className="border-t border-hairline bg-white lg:hidden"
        >
          <ul className="flex flex-col p-2">
            <Active>
              {(isActive) =>
                [
                  ...LINKS,
                  { href: "/settings", label: "Profile & Settings" },
                ].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isActive(l.href) ? "page" : undefined}
                      className={cn(
                        "block rounded-lg px-3 py-3 text-sm",
                        isActive(l.href)
                          ? "bg-brand-50 font-semibold text-brand-800"
                          : "text-ink hover:bg-gray-50",
                      )}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))
              }
            </Active>
          </ul>
        </nav>
      )}
    </header>
  );
}

function NotificationsButton() {
  const { data: unread = 0 } = useUnreadCount();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_NOTIFICATIONS, show);
    return () => window.removeEventListener(OPEN_NOTIFICATIONS, show);
  }, []);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative grid size-10 place-items-center rounded-[12px] border border-hairline hover:bg-gray-50 pop"
        aria-label={
          unread ? `Notifications, ${unread} unread` : "Notifications"
        }
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span
            className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent-red px-1 text-[11px] font-semibold text-white"
            aria-hidden
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <NotificationsPanel open={open} onOpenChange={setOpen} />
    </>
  );
}

function ProfileMenu() {
  const { data } = useMe();
  const { data: account } = useSalaryAccount();
  const [open, setOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();
  const user = data?.user;
  const fullName = user ? `${user.firstName} ${user.lastName}` : "";
  const initials = user
    ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`
    : "";

  // "View Account Details" on the dashboard opens this panel.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_PROFILE, show);
    return () => window.removeEventListener(OPEN_PROFILE, show);
  }, []);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await auth.logout();
    } catch {
      /* the BFF clears the cookie regardless */
    }
    qc.clear();
    router.replace("/?auth=login");
  };

  const avatar = (size: string, text: string) =>
    user?.profileImageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.profileImageUrl}
        alt=""
        className={cn(size, "rounded-full object-cover")}
      />
    ) : (
      <span
        className={cn(
          size,
          text,
          "grid place-items-center rounded-full bg-brand-100 font-semibold text-brand-800",
        )}
        aria-hidden
      >
        {initials || <UserIcon className="size-1/2" />}
      </span>
    );

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          className="flex h-10 items-center gap-2 rounded-[12px] border border-hairline px-2 hover:bg-gray-50 sm:px-3"
          aria-label="Account details"
        >
          {avatar("size-[23px]", "text-[10px]")}
          <span className="hidden text-sm text-ink sm:inline">
            {user?.firstName ?? "Account"}
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={10}
            collisionPadding={12}
            aria-label="Account details"
            className="z-50 w-[min(400px,calc(100vw-24px))] rounded-[24px] bg-white shadow-[0_20px_40px_rgba(16,24,40,0.12)] focus:outline-none"
          >
            <div className="flex items-center gap-4 border-b border-[#e9e9e9] px-6 py-5">
              {avatar("size-10", "text-sm")}
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-semibold text-black">
                  {fullName || "—"}
                </p>
                <p className="text-sm text-gray-500">Tier {user?.tier ?? 1}</p>
              </div>
              <Popover.Close
                className="grid size-9 place-items-center rounded-lg text-[#5f6b7a] hover:bg-gray-50 pop"
                aria-label="Close"
              >
                <X className="size-5" aria-hidden />
              </Popover.Close>
            </div>
            <div className="border-b border-[#e9e9e9] px-6 py-5">
              {account?.status === "active" && account.accountNumber ? (
                <dl className="flex flex-col gap-3">
                  <div>
                    <div className="flex items-start justify-between">
                      <dt className="text-sm text-gray-500">Account Number:</dt>
                      <button
                        type="button"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(account.accountNumber!)
                            .then(() => toast.success("Account number copied"))
                        }
                        className="grid size-8 place-items-center rounded-md hover:bg-gray-50 pop"
                        aria-label="Copy account number"
                      >
                        <CopyIcon />
                      </button>
                    </div>
                    <dd className="text-[28px] leading-tight text-black tabular-nums">
                      {account.accountNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Account Name:</dt>
                    <dd className="text-base text-black">
                      {account.accountName ?? fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Bank Name:</dt>
                    <dd className="text-base text-black">
                      {account.bankName ?? "—"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div>
                  <p className="text-sm text-gray-500">Account Number:</p>
                  <p className="mt-1 text-base text-black">
                    {account?.status === "pending"
                      ? "Your dedicated account is being created. It will show here shortly."
                      : account?.status === "failed"
                        ? "We couldn't create your account yet. Our team has been notified."
                        : "Complete KYC to get your dedicated salary account number."}
                  </p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 px-6 py-5">
              <Button
                variant="secondary"
                size="lg"
                className="font-normal"
                onClick={() => {
                  setOpen(false);
                  setConfirmOut(true);
                }}
              >
                Log Out
              </Button>
              <Button asChild size="lg" className="font-normal">
                <Link href="/settings" onClick={() => setOpen(false)}>
                  View Profile
                </Link>
              </Button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {signingOut && <BrandLoader variant="overlay" label="Signing you out" />}
      <SignOutDialog
        open={confirmOut && !signingOut}
        onOpenChange={setConfirmOut}
        onConfirm={signOut}
        busy={signingOut}
      />
    </>
  );
}

/** "Sign out of Paysplit?" (design: signout-modal-on-dashboard). */
function SignOutDialog({
  open,
  onOpenChange,
  onConfirm,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white shadow-[0_20px_40px_rgba(16,24,40,0.12)] focus:outline-none">
          <div className="border-b border-[#e9e9e9] px-6 pt-6 pb-5">
            <Dialog.Title className="font-display text-lg font-semibold text-[#101828]">
              Sign out of Paysplit?
            </Dialog.Title>
            <Dialog.Description className="mt-1 font-display text-[15px] leading-6 text-[#475467]">
              If you sign out, you&apos;ll need to sign in again to access your
              account.
            </Dialog.Description>
          </div>
          <div className="grid grid-cols-2 gap-3 px-6 py-6">
            <Dialog.Close asChild>
              <Button variant="secondary" size="lg" className="font-normal">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              size="lg"
              className="font-normal"
              loading={busy}
              onClick={onConfirm}
            >
              Sign out
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
