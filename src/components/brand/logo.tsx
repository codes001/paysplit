import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * PaySplit mark (Figma "vuesax/bold/forbidden"): an octagon split by a diagonal
 * gap, with the slash poking out at two corners. Vector-traced from the Figma
 * export (public/brand/logo-icon.png) so it stays crisp at any size and can
 * render in brand blue (nav) or black (auth modals).
 */
const OCTAGON = "M9.82 2.5h10.36l7.32 7.32v10.36l-7.32 7.32H9.82L2.5 20.18V9.82z";

export function LogoMark({ className, tone = "brand" }: { className?: string; tone?: "brand" | "ink" }) {
  const id = useId();
  const color = tone === "ink" ? "#000" : "var(--color-brand-500)";
  return (
    <svg viewBox="0 0 30 30" className={cn("size-[30px]", className)} aria-hidden focusable="false">
      <defs>
        {/* Cut a diagonal gap through the octagon */}
        <mask id={`${id}-gap`}>
          <rect width="30" height="30" fill="white" />
          <path d="M1 29 29 1" stroke="black" strokeWidth="2.4" />
        </mask>
        {/* Show the slash only where it leaves the octagon */}
        <mask id={`${id}-ends`}>
          <rect width="30" height="30" fill="white" />
          <path d={OCTAGON} fill="black" />
        </mask>
      </defs>
      <path d={OCTAGON} fill={color} mask={`url(#${id}-gap)`} />
      <path d="M3.2 26.8 26.8 3.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" mask={`url(#${id}-ends)`} />
    </svg>
  );
}

export function Logo({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("flex items-center gap-[9px]", className)}>
      <LogoMark />
      <span className={cn("text-base font-medium", inverse ? "text-white" : "text-ink")}>Paysplit</span>
    </span>
  );
}
