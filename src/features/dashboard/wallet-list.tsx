"use client";

import { BriefcaseBusiness, ChevronRight, GraduationCap, HeartPulse, House, PiggyBank, Plane, ShoppingBasket, Wallet as WalletIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import type { Wallet } from "@/lib/api/types";
import { formatNaira } from "@/lib/money";
import { useCategories, useWallets } from "@/lib/queries";

/** Solid tile colour and row tint per accent colour (design: green / orange / purple rows). */
export const ACCENTS: Record<string, { tile: string; tint: string }> = {
  green: { tile: "#0f9523", tint: "#effbf1" },
  orange: { tile: "#fc4f24", tint: "#fff3ef" },
  purple: { tile: "#8a38f5", tint: "#f3ebfd" },
  blue: { tile: "#1f6493", tint: "#ebf6fe" },
  red: { tile: "#d92d20", tint: "#fef0ef" },
  yellow: { tile: "#a86b00", tint: "#fff8e6" },
  teal: { tile: "#0e7c70", tint: "#e8f8f6" },
  pink: { tile: "#c11574", tint: "#fdf0f7" },
};

/** Category icon for a wallet, picked from its category / name. */
export function WalletGlyph({ text, className, strokeWidth }: { text: string; className?: string; strokeWidth?: number }) {
  const t = text.toLowerCase();
  const p = { className, strokeWidth };
  if (/vacation|travel|trip/.test(t)) return <Plane {...p} />;
  if (/emergenc|health|medical/.test(t)) return <HeartPulse {...p} />;
  if (/invest|wealth/.test(t)) return <ShoppingBasket {...p} />;
  if (/rent|hous|home/.test(t)) return <House {...p} />;
  if (/school|educat|fees/.test(t)) return <GraduationCap {...p} />;
  if (/saving/.test(t)) return <PiggyBank {...p} />;
  if (/business|work/.test(t)) return <BriefcaseBusiness {...p} />;
  return <WalletIcon {...p} />;
}

export function WalletList({ onCreate }: { onCreate: () => void }) {
  const wallets = useWallets();
  const categories = useCategories().data ?? [];
  const catName = (w: Wallet) => w.category?.name ?? categories.find((c) => c.id === w.categoryId)?.name ?? "";
  const list = wallets.data ?? [];

  return (
    <section aria-labelledby="wallets-title" className="flex flex-col rounded-[24px] border border-[#eeeeee] bg-[#f9f9f9] p-2">
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 id="wallets-title" className="text-lg text-ink">
          Wallets
        </h2>
        <Link href="/destinations?tab=wallets" className="grid size-8 place-items-center rounded-md hover:bg-gray-100 pop" aria-label="All wallets">
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>
      {wallets.isPending ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[66px] w-full rounded-[16px]" />
          ))}
        </div>
      ) : wallets.isError ? (
        <ErrorState error={wallets.error} onRetry={() => wallets.refetch()} />
      ) : list.length ? (
        <ul className="flex max-h-[250px] flex-col gap-0 overflow-y-auto rounded-[16px]">
          {list.map((w) => {
            const a = ACCENTS[w.accentColor] ?? ACCENTS.blue;
            const bal = Number.isSafeInteger(w.balance) ? w.balance : Math.round(Number(w.balance) || 0);
            return (
              <li key={w.id} className="-mt-3 first:mt-0">
                <Link
                  href={`/destinations/wallets/${w.id}`}
                  className="flex items-center gap-3 rounded-[16px] px-5 pt-4 pb-6 hover:brightness-[0.98]"
                  style={{ background: a.tint }}
                >
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[8px] text-white" style={{ background: a.tile }}>
                    <WalletGlyph text={`${catName(w)} ${w.name}`} className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium text-[#171918]">{w.name}</span>
                    <span className="block truncate text-sm text-[#5f5f5f]">{catName(w)}</span>
                  </span>
                  <span className="text-lg whitespace-nowrap text-[#171918]">{formatNaira(bal)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
          <p className="text-xl text-black">No wallet yet</p>
          <p className="mt-1 max-w-[260px] text-base text-[#414141]">You have no wallet to display yet. Create a wallet</p>
          <Button size="sm" className="mt-3 h-9 px-3 text-base font-normal" onClick={onCreate}>
            Create Wallet
          </Button>
        </div>
      )}
    </section>
  );
}
