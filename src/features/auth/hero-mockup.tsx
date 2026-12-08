/**
 * The Figma hero uses a MacBook mockup image that couldn't be exported from the
 * sandbox. Until public/landing-mockup.png is added, render a lightweight
 * illustrative card built from the dashboard's own visual language.
 */
export function HeroMockup() {
  return (
    <div aria-hidden className="relative hidden justify-self-end lg:block">
      <div className="w-[560px] rotate-[-2deg] rounded-[20px] border border-white/10 bg-white p-5 text-ink shadow-2xl">
        <div className="mb-4 flex items-center justify-between text-xs text-gray-600">
          <span className="font-medium text-ink">Paysplit</span>
          <span>Dashboard · Transactions · Destination · Split Rules</span>
        </div>
        <div className="rounded-[16px] bg-gradient-to-br from-brand-850 to-black p-5 text-white">
          <p className="text-lg">Good Afternoon, Paul!</p>
          <p className="text-xs text-gray-300">Salary account balance</p>
          <p className="mt-2 text-3xl font-medium">₦850,000</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            ["Split Allocation", "₦612,500"],
            ["Total in Wallets", "₦1,610,000"],
            ["Next Split Run", "Nov 25, 2026"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[12px] bg-gray-50 p-3">
              <p className="text-[11px] text-gray-600">{k}</p>
              <p className="mt-1 text-sm font-medium">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
          <div className="flex h-full w-[72%]">
            <span className="w-1/4 bg-brand-500" />
            <span className="w-1/5 bg-[#38d9e8]" />
            <span className="w-1/5 bg-black" />
            <span className="w-1/5 bg-brand-800" />
            <span className="flex-1 bg-brand-300" />
          </div>
        </div>
      </div>
    </div>
  );
}
