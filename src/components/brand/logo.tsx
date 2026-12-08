import { cn } from "@/lib/cn";

/**
 * Placeholder brand mark. The Figma logo is the "vuesax/bold/forbidden" glyph;
 * Figma assets couldn't be downloaded in the build sandbox — replace this SVG
 * with the exported file (public/logo.svg) when available.
 */
export function LogoMark({ className, tone = "brand" }: { className?: string; tone?: "brand" | "ink" }) {
  return (
    <svg viewBox="0 0 30 30" className={cn("size-[30px]", className)} aria-hidden focusable="false">
      <circle cx="15" cy="15" r="13" fill={tone === "ink" ? "#000" : "var(--color-brand-500)"} />
      <path d="M7.5 22.5 22.5 7.5" stroke="white" strokeWidth="3" strokeLinecap="round" />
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
