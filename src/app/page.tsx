import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { AuthFlow } from "@/features/auth/auth-flow";
import { AuthLink } from "@/features/auth/auth-link";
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
      <header className="sticky top-0 z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-[21px] sm:px-6 lg:px-[50px]">
        <div className="shrink-0 lg:w-[240px]">
          <Logo inverse />
        </div>
        <nav aria-label="Site" className="hidden lg:block">
          <ul className="flex gap-10 whitespace-nowrap text-base leading-6 text-[#faf9f6]">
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
        <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2 lg:w-[240px] lg:justify-between">
          <AuthLink step="login" className="flex h-11 items-center gap-2 whitespace-nowrap rounded-[12px] px-3 text-sm hover:bg-white/10 sm:h-12 sm:px-4 lg:h-[60px]">
            Login <ArrowRight className="hidden size-4 sm:block" aria-hidden />
          </AuthLink>
          <AuthLink step="signup" className="flex h-11 items-center gap-2 whitespace-nowrap rounded-[12px] bg-brand-650 px-3 text-[13.85px] leading-[1.3] hover:bg-brand-700 sm:h-12 sm:px-4 lg:h-[60px]">
            Get Started <ArrowRight className="hidden size-4 sm:block" aria-hidden />
          </AuthLink>
        </div>
      </header>

      <main id="main" className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col xl:block xl:h-[801px] xl:flex-none">
        {/* Figma "div.circle-pink": dark blur that seats the laptop in the scene */}
        <div aria-hidden className="pointer-events-none absolute bottom-[-416px] left-[calc(50%+260px)] top-[497px] hidden w-[720px] -translate-x-1/2 rounded-full bg-[#121212]/80 blur-[97px] xl:block" />
        <section id="hero" className="relative flex flex-col gap-8 px-4 pb-10 pt-10 sm:px-6 sm:pt-16 md:px-14 xl:absolute xl:left-0 xl:top-[170px] xl:gap-[33px] xl:p-0 xl:pl-14">
          <h1 className="max-w-[493px] font-[Arimo,Arial,sans-serif] text-[40px] leading-[1.05] sm:text-5xl md:text-[70px] md:leading-[61px]">
            We automate salary partitions that ignite financial clarity.
          </h1>
          <StoreBadges />
        </section>
        <HeroMockup />
      </main>

      <Suspense>
        <AuthFlow />
      </Suspense>
    </div>
  );
}
