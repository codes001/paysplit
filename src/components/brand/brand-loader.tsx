import { cn } from "@/lib/cn";
import { LogoMark } from "./logo";

/**
 * Branded loader: the PaySplit mark inside a rotating gradient ring.
 * - "page": fills the content area while a route or its data loads.
 * - "overlay": covers the screen during transitions (signing in/out) so the
 *   user never sees a half-rendered page or can click twice.
 * Announced to screen readers; the ring stops spinning with reduced motion.
 */
export function BrandLoader({
  label = "Loading",
  variant = "page",
  className,
}: {
  label?: string;
  variant?: "page" | "overlay";
  className?: string;
}) {
  const body = (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-5">
      <LoaderMark />
      <p className="text-sm font-medium text-gray-700">
        {label}
        <span className="inline-block w-4 text-left" aria-hidden>
          <span className="animate-[ps-dots_1.2s_steps(4,end)_infinite] inline-block overflow-hidden align-bottom whitespace-nowrap">…</span>
        </span>
      </p>
    </div>
  );

  if (variant === "overlay") {
    return (
      <div className={cn("fixed inset-0 z-[60] grid place-items-center bg-white/85 backdrop-blur-sm", className)}>{body}</div>
    );
  }
  return <div className={cn("grid min-h-[60vh] place-items-center", className)}>{body}</div>;
}

export function LoaderMark({ size = 72 }: { size?: number }) {
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }} aria-hidden>
      {/* Gradient ring: conic fill masked to a 3px band, rotating */}
      <span
        className="absolute inset-0 animate-spin rounded-full [animation-duration:1.1s]"
        style={{
          background: "conic-gradient(from 0deg, transparent 0deg, var(--color-brand-200) 90deg, var(--color-brand-500) 300deg, var(--color-brand-500) 360deg)",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))",
          WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))",
        }}
      />
      <span className="absolute inset-[3px] rounded-full bg-brand-50" />
      <LogoMark className="relative" />
    </span>
  );
}
