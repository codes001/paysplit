import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";

/**
 * Figma "MacBook #13" (6239:53822) as exported from the 801px hero frame:
 * 1360×801 with transparency, placed at x=80, y=0 (the frame clips at the hero's
 * right and bottom edges, so the export already carries the laptop's offset).
 * Until the file exists, a CSS stand-in keeps the layout from collapsing.
 */
const MOCKUP = "/landing/mockup.png";
const hasMockup = existsSync(path.join(process.cwd(), "public", MOCKUP));

export function HeroMockup() {
  if (hasMockup) {
    return (
      <div aria-hidden className="pointer-events-none absolute left-[80px] top-0 hidden h-[801px] w-[1360px] lg:block">
        <Image src={MOCKUP} alt="" width={1360} height={801} priority sizes="1360px" className="size-full" />
      </div>
    );
  }

  return (
    <div aria-hidden className="pointer-events-none absolute left-[614px] top-[180px] hidden lg:block">
      <div className="w-[571px] rounded-t-[14px] border-[10px] border-b-0 border-[#1a1a1a] bg-white p-5 text-ink shadow-2xl">
        <div className="mb-4 flex items-center justify-between text-xs text-gray-600">
          <span className="font-medium text-ink">Paysplit</span>
          <span>Dashboard · Transactions · Destination · Split Rules</span>
        </div>
        <div className="rounded-[16px] bg-gradient-to-br from-brand-850 to-black p-5 text-white">
          <p className="text-lg">Good Afternoon, Paul!</p>
          <p className="mt-6 text-xs text-gray-300">Unallocated Balance</p>
          <p className="text-3xl font-medium">₦850,000</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            ["Split Allocation", "₦612,500"],
            ["Total in Vaults", "₦1,610,000"],
            ["Next Split Run", "Nov 25, 2026"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[12px] bg-gray-50 p-3">
              <p className="text-[11px] text-gray-600">{k}</p>
              <p className="mt-1 text-sm font-medium">{v}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="-ml-[50px] h-4 w-[671px] rounded-b-[20px] bg-gradient-to-b from-[#3a3a3a] to-[#111]" />
    </div>
  );
}
