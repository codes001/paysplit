import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { AuthFlow } from "@/features/auth/auth-flow";
import { HeroMockup } from "@/features/auth/hero-mockup";
import { StoreBadges } from "@/features/auth/store-badges";
import "@fontsource/arimo/400.css";

/**
 * Landing page — mirrors Figma "Landing Page" (6239:53804): top bar, 70px Arimo
 * headline, store badges, MacBook mockup. Auth modals open on top via ?auth=.
 */
export default function Home() {
  return (
    <div
      className="relative isolate flex min-h-dvh flex-col overflow-hidden text-white"
      style={{
        background:
          "radial-gradient(60% 70% at 13% 115%, rgb(51 167 245 / 0.31), transparent 70%), radial-gradient(45% 70% at 67% 112%, rgb(51 167 245 / 0.23), transparent 70%), linear-gradient(90deg, #000 0%, #121212 100%)",
      }}
    >
      <header className="sticky top-0 z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-[21px] md:px-[50px]">
        <div className="md:w-[240px]">
          <Logo inverse />
        </div>
        <nav aria-label="Site" className="hidden md:block">
          <ul className="flex gap-10 text-base leading-6 text-[#faf9f6]">
            <li>
              <a href="#hero" className="hover:underline">About PaySplit</a>
            </li>
            <li>
              <a href="#hero" className="hover:underline">Blog</a>
            </li>
            <li>
              <a href="mailto:support@paysplit.example" className="hover:underline">Contact</a>
            </li>
          </ul>
        </nav>
        <div className="flex items-center justify-end gap-2 md:w-[240px] md:justify-between">
          <Link href="/?auth=login" scroll={false} className="flex h-12 items-center gap-2 rounded-[12px] px-4 text-sm hover:bg-white/10 md:h-[60px]">
            Login <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/?auth=signup" scroll={false} className="flex h-12 items-center gap-2 rounded-[12px] bg-brand-650 px-4 text-[13.85px] leading-[1.3] hover:bg-brand-700 md:h-[60px]">
            Get Started <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </header>

      <main id="main" className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 lg:h-[801px] lg:flex-none">
        <HeroMockup />
        {/* Figma "div.circle-pink": dark blur that seats the laptop in the scene */}
        <div aria-hidden className="pointer-events-none absolute bottom-[-416px] left-[calc(50%+260px)] top-[497px] hidden w-[720px] -translate-x-1/2 rounded-full bg-[#121212]/80 blur-[97px] lg:block" />
        <section id="hero" className="relative flex flex-col gap-[33px] px-5 pb-16 pt-16 md:px-14 lg:absolute lg:left-0 lg:top-[170px] lg:p-0 lg:pl-14">
          <h1 className="max-w-[493px] font-[Arimo,Arial,sans-serif] text-5xl leading-[1.05] md:text-[70px] md:leading-[61px]">
            We automate salary partitions that ignite financial clarity.
          </h1>
          <StoreBadges />
        </section>
      </main>

      <Suspense>
        <AuthFlow />
      </Suspense>
    </div>
  );
}
