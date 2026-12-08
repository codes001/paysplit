import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { AuthFlow } from "@/features/auth/auth-flow";
import { HeroMockup } from "@/features/auth/hero-mockup";

/** Landing (Figma "Landing Page" 6239:53804). Auth modals open on top via ?auth=. */
export default function Home() {
  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden text-white"
      style={{
        background:
          "radial-gradient(60% 70% at 13% 115%, rgb(51 167 245 / 0.31), transparent 70%), radial-gradient(45% 70% at 67% 112%, rgb(51 167 245 / 0.23), transparent 70%), linear-gradient(90deg, #000 0%, #121212 100%)",
      }}
    >
      <header className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-5 md:px-[50px]">
        <Logo inverse />
        <nav aria-label="Site" className="hidden md:block">
          <ul className="flex gap-10 text-base text-[#faf9f6]">
            <li>
              <a href="#about" className="hover:underline">About PaySplit</a>
            </li>
            <li>
              <a href="#about" className="hover:underline">Blog</a>
            </li>
            <li>
              <a href="mailto:support@paysplit.example" className="hover:underline">Contact</a>
            </li>
          </ul>
        </nav>
        <div className="flex items-center gap-2 md:gap-4">
          <Link href="/?auth=login" scroll={false} className="flex h-12 items-center gap-2 rounded-[12px] px-3 text-sm hover:bg-white/10 md:h-[60px] md:px-4">
            Login <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/?auth=signup" scroll={false} className="flex h-12 items-center gap-2 rounded-[12px] bg-brand-650 px-4 text-sm hover:bg-brand-700 md:h-[60px]">
            Get Started <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </header>

      <main id="main" className="relative mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-10 px-5 pb-16 pt-10 md:px-14 lg:grid-cols-[minmax(0,493px)_1fr]">
        <div className="flex flex-col gap-8">
          <h1 id="about" className="font-[Arimo,Arial,Helvetica,sans-serif] text-5xl leading-[1.05] md:text-[70px] md:leading-[61px]">
            We automate salary partitions that ignite financial clarity.
          </h1>
          <p className="max-w-md text-lg text-gray-300">
            Set your rules once. Every payday, PaySplit sends your salary to savings, bills and the people you support — and keeps a clear record of every naira.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/?auth=signup" scroll={false} className="flex h-[60px] items-center gap-2 rounded-[12px] bg-brand-650 px-6 font-medium hover:bg-brand-700">
              Create your free account <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
        <HeroMockup />
      </main>

      <Suspense>
        <AuthFlow />
      </Suspense>
    </div>
  );
}
