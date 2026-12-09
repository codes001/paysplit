"use client";

import "@fontsource/arimo/400.css";
import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronRight, Plus, Share } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/endpoints";
import { cn } from "@/lib/cn";
import { greeting, TZ } from "@/lib/dates";
import { qk, useMe } from "@/lib/queries";
import { openNotifications } from "./events";

const ROTATE_MS = 6000;

// Client-only clock for the greeting (null while server-rendering, so there's no mismatch).
let pageLoadedAt: Date | null = null;
const clientNow = () => (pageLoadedAt ??= new Date());
const noopSubscribe = () => () => {};

/** "Saturday, December 25th, 2025" — weekday in bold, as in the design. */
function todayParts(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric", year: "numeric" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const day = Number(p.day);
  const suffix = day % 100 >= 11 && day % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return { weekday: p.weekday, rest: `${p.month} ${day}${suffix}, ${p.year}` };
}

export function Hero({ onCreateWallet, welcomeText }: { onCreateWallet: () => void; welcomeText: string }) {
  const me = useMe();
  const first = me.data?.user?.firstName;
  // Computed on the client only, so the greeting matches the user's current time.
  const now = useSyncExternalStore(noopSubscribe, clientNow, () => null);
  const date = now ? todayParts(now) : null;

  return (
    <section
      aria-label="Overview"
      className="relative isolate overflow-hidden bg-[#020507] text-white"
      style={{
        backgroundImage:
          "radial-gradient(120% 130% at 35% 120%, #0f3047 0%, #0a2131 32%, rgba(5,13,19,0.6) 62%, transparent 80%), linear-gradient(180deg, #000 0%, #0b0d0e 55%, #141414 100%)",
      }}
    >
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 pt-8 pb-6 md:px-9 lg:min-h-[340px] lg:grid-cols-[1fr_330px_1fr] lg:items-end lg:gap-8 lg:pt-0 lg:pb-[19px]">
        <div className="lg:pb-0.5">
          <h1 className="font-[Arimo,Arial,sans-serif] text-[32px] leading-tight sm:text-[40px] xl:text-[44px] xl:leading-[54px]">
            {now ? greeting(now) : "Welcome"}
            {first ? `, ${first}!` : "!"}
          </h1>
          <p className="mt-2 text-base text-[#c2c2c2] sm:text-[17px]">
            {date ? (
              <>
                <span className="font-semibold text-white">{date.weekday},</span> {date.rest}
              </>
            ) : (
              <span className="invisible">Loading date</span>
            )}
          </p>
        </div>

        <NotificationCarousel welcomeText={welcomeText} />

        <div className="flex gap-3 lg:justify-end">
          <ExportButton />
          <Button size="lg" onClick={onCreateWallet} className="h-[60px] flex-1 gap-2 px-6 text-base font-normal sm:flex-none">
            <Plus className="size-5" aria-hidden /> Create Wallet
          </Button>
        </div>
      </div>
    </section>
  );
}

function ExportButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={async () => {
        setBusy(true);
        try {
          await api.transactions.exportCsv({});
          toast.success("Statement downloaded");
        } catch (e) {
          toast.error(e instanceof ApiError ? e.message : "We couldn't export your statement. Try again.");
        } finally {
          setBusy(false);
        }
      }}
      className="lift inline-flex h-[60px] flex-1 items-center justify-center gap-2 rounded-[12px] border border-white/25 bg-black/40 px-6 text-base text-white hover:border-white/50 hover:bg-white/10 hover:shadow-[0_12px_28px_-12px_rgba(92,185,247,0.6)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-70 sm:flex-none"
    >
      {busy ? "Exporting…" : "Export"} <Share className="size-5" aria-hidden />
    </button>
  );
}

/**
 * Notification carousel (design: front card with two faded cards behind it).
 * Rotates every 6 s; pauses on hover/focus and when reduced motion is on.
 */
function NotificationCarousel({ welcomeText }: { welcomeText: string }) {
  const feed = useQuery({
    queryKey: qk.notifications({ limit: 3, page: 1 }),
    queryFn: () => api.notifications.list({ limit: 3, page: 1 }),
  });
  const items = (feed.data?.items ?? [])
    .map((n) => n.body ?? n.message ?? n.title)
    .filter((t): t is string => typeof t === "string" && t.trim() !== "");
  const slides = items.length ? items : [welcomeText];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = index % slides.length;

  useEffect(() => {
    if (paused || slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  return (
    <div
      className="relative lg:-mb-[19px] lg:h-[242px] lg:self-end"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Faded cards peeking out behind (decorative). */}
      {[1, 2].map((n) => (
        <div
          key={n}
          aria-hidden
          className="absolute inset-0 hidden rounded-t-[24px] border border-white/5 bg-gradient-to-b from-[#0b2333]/70 to-transparent lg:block"
          style={{ transform: `translate(${n * 46}px, ${n * 66 + (n - 1) * 20}px)`, opacity: n === 1 ? 0.45 : 0.25 }}
        >
          <span className="absolute top-6 right-6 flex items-center gap-1 text-[#33a7f5]/60">
            View <ChevronRight className="size-4" />
          </span>
        </div>
      ))}
      <section
        aria-roledescription="carousel"
        aria-label="Notifications"
        className="relative flex h-full min-h-[200px] flex-col rounded-[24px] bg-gradient-to-b from-[#081b28] to-[#0a2130] p-6 shadow-[0_-8px_40px_rgba(0,0,0,0.35)] lg:rounded-b-none"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-base">
            <Bell className="size-4" aria-hidden /> Notification
          </span>
          <button
            type="button"
            onClick={openNotifications}
            className="flex items-center gap-1 rounded text-base text-[#5cb9f7] hover:underline focus-visible:outline-2 focus-visible:outline-white"
          >
            View <ChevronRight className="size-4" aria-hidden />
            <span className="sr-only">all notifications</span>
          </button>
        </div>
        <p aria-live={paused ? "polite" : "off"} className="mt-8 line-clamp-4 text-lg leading-[27px] text-white">
          {slides[current]}
        </p>
        {slides.length > 1 && (
          <div className="mt-auto flex justify-center gap-1 pt-4" role="tablist" aria-label="Choose notification">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === current}
                aria-label={`Notification ${i + 1} of ${slides.length}`}
                onClick={() => setIndex(i)}
                className={cn("h-1 rounded-full transition-all", i === current ? "w-7 bg-[#33a7f5]" : "w-1.5 bg-white/30")}
              />
            ))}
          </div>
        )}
        {slides.length === 1 && (
          <div aria-hidden className="mt-auto flex justify-center gap-1 pt-4">
            <span className="h-1 w-7 rounded-full bg-[#33a7f5]" />
            <span className="h-1 w-1.5 rounded-full bg-white/30" />
            <span className="h-1 w-1.5 rounded-full bg-white/30" />
          </div>
        )}
      </section>
    </div>
  );
}
