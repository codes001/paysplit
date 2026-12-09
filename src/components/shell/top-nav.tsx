"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import { Bell, Copy, LogOut, Menu, Search, Settings, User as UserIcon, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BrandLoader } from "@/components/brand/brand-loader";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { auth } from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { useMe, useSalaryAccount, useUnreadCount } from "@/lib/queries";
import { NotificationsPanel } from "./notifications-panel";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transactions", label: "Transactions" },
  { href: "/destinations", label: "Destination" },
  { href: "/split-rules", label: "Split Rules" },
];

export function TopNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  // KYC lives under Dashboard in the design's breadcrumb ("Dashboard / Onboarding").
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) || (href === "/dashboard" && pathname.startsWith("/kyc"));

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-white">
      <div className="mx-auto flex h-[63px] max-w-[1440px] items-center justify-between gap-4 px-4 md:px-9">
        <Link href="/dashboard" className="shrink-0 rounded-md" aria-label="PaySplit dashboard">
          <Logo />
        </Link>

        <nav aria-label="Primary" className="hidden h-full lg:block">
          <ul className="flex h-full items-end">
            {LINKS.map((l) => (
              <li key={l.href} className="h-full">
                <Link
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "flex h-full items-center border-b-4 px-3 text-sm text-ink transition-colors hover:text-brand-700",
                    isActive(l.href) ? "border-brand-500 font-semibold" : "border-transparent",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2 md:gap-3">
          <Link
            href="/transactions?focus=search"
            className="hidden size-10 place-items-center rounded-[12px] border border-hairline hover:bg-gray-50 sm:grid"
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
            {mobileOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav id="mobile-nav" aria-label="Primary" className="border-t border-hairline bg-white lg:hidden">
          <ul className="flex flex-col p-2">
            {[...LINKS, { href: "/settings", label: "Profile & Settings" }].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "block rounded-lg px-3 py-3 text-sm",
                    isActive(l.href) ? "bg-brand-50 font-semibold text-brand-800" : "text-ink hover:bg-gray-50",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

function NotificationsButton() {
  const { data: unread = 0 } = useUnreadCount();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative grid size-10 place-items-center rounded-[12px] border border-hairline hover:bg-gray-50"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent-red px-1 text-[11px] font-semibold text-white" aria-hidden>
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
  const [confirmOut, setConfirmOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();
  const user = data?.user;
  const initials = user ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}` : "";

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

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          className="flex h-10 items-center gap-2 rounded-[12px] border border-hairline px-2 hover:bg-gray-50 sm:px-3"
          aria-label="Account menu"
        >
          {user?.profileImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.profileImageUrl} alt="" className="size-[23px] rounded-full object-cover" />
          ) : (
            <span className="grid size-[23px] place-items-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-800" aria-hidden>
              {initials || <UserIcon className="size-3" />}
            </span>
          )}
          <span className="hidden text-sm text-ink sm:inline">{user?.firstName ?? "Account"}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 w-[300px] rounded-[16px] border border-gray-100 bg-white p-4 shadow-[var(--shadow-xl)]"
          >
            <div className="mb-3">
              <p className="font-medium text-ink">
                {user ? `${user.firstName} ${user.lastName}` : "—"}
              </p>
              {user?.tier !== undefined && <p className="text-xs text-muted">Tier {user.tier}</p>}
            </div>
            {account?.status === "active" && account.accountNumber && (
              <div className="mb-3 rounded-[12px] bg-gray-50 p-3 text-sm">
                <p className="text-xs text-muted">Account number</p>
                <div className="flex items-center justify-between">
                  <span className="text-xl font-medium tracking-wide">{account.accountNumber}</span>
                  <DropdownMenu.Item
                    className="grid size-8 place-items-center rounded-md hover:bg-white data-[highlighted]:bg-white data-[highlighted]:outline-2 data-[highlighted]:outline-brand-700"
                    onSelect={(e) => {
                      e.preventDefault();
                      navigator.clipboard.writeText(account.accountNumber!).then(() => toast.success("Account number copied"));
                    }}
                    aria-label="Copy account number"
                  >
                    <Copy className="size-4" aria-hidden />
                  </DropdownMenu.Item>
                </div>
                <p className="mt-2 text-xs text-muted">Account name</p>
                <p>{account.accountName}</p>
                <p className="mt-2 text-xs text-muted">Bank</p>
                <p>{account.bankName}</p>
              </div>
            )}
            <div className="flex gap-2">
              <DropdownMenu.Item asChild onSelect={() => setConfirmOut(true)}>
                <Button variant="secondary" size="sm" className="flex-1 data-[highlighted]:ring-2 data-[highlighted]:ring-brand-700">
                  <LogOut className="size-4" aria-hidden /> Log out
                </Button>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild>
                <Button asChild size="sm" className="flex-1 data-[highlighted]:ring-2 data-[highlighted]:ring-brand-800">
                  <Link href="/settings">
                    <Settings className="size-4" aria-hidden /> View profile
                  </Link>
                </Button>
              </DropdownMenu.Item>
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      {signingOut && <BrandLoader variant="overlay" label="Signing you out" />}
      <Modal
        open={confirmOut && !signingOut}
        onOpenChange={setConfirmOut}
        title="Sign out of PaySplit?"
        description="If you sign out, you'll need to sign in again to access your account."
        align="start"
        className="max-w-[400px]"
      >
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmOut(false)}>
            Cancel
          </Button>
          <Button className="flex-1" loading={signingOut} onClick={signOut}>
            Sign out
          </Button>
        </div>
      </Modal>
    </>
  );
}
