import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

// Figma "Component 1": primary / hovered / inactive / outline / text link; large 56–60px, small 48px.
//
// Motion: every button except text links lifts 2px on hover with a soft shadow
// (the `lift` utility in globals.css) and presses down on click. Primary buttons
// also get a light sweep across them. All of it is off under reduced motion, and
// disabled buttons stay still.
const SHINE =
  "before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-1/2 before:-translate-x-[160%] before:skew-x-[-20deg] before:bg-gradient-to-r before:from-transparent before:via-white/35 before:to-transparent before:transition-transform before:duration-700 before:ease-out hover:before:translate-x-[300%] disabled:before:hidden motion-reduce:before:hidden";

const buttonVariants = cva(
  "relative isolate inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[12px] font-medium disabled:cursor-not-allowed aria-disabled:cursor-not-allowed [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg:not(.animate-spin)]:scale-110",
  {
    variants: {
      variant: {
        primary: `lift bg-brand-650 text-white shadow-[var(--shadow-xs)] hover:bg-brand-700 hover:shadow-[0_12px_24px_-10px_rgba(31,100,147,0.75)] active:bg-brand-800 active:shadow-[var(--shadow-xs)] disabled:bg-brand-200 disabled:text-white disabled:shadow-none ${SHINE}`,
        outline:
          "lift border border-brand-650 bg-white text-brand-700 hover:bg-brand-50 hover:shadow-[0_10px_22px_-12px_rgba(31,100,147,0.55)] disabled:border-gray-200 disabled:text-gray-500 disabled:shadow-none",
        secondary:
          "lift border border-field bg-white text-label shadow-[var(--shadow-xs)] hover:border-brand-500 hover:text-brand-700 hover:shadow-[0_10px_22px_-12px_rgba(16,24,40,0.35)] disabled:text-gray-500 disabled:shadow-none disabled:hover:border-field",
        danger: `lift bg-danger text-white hover:bg-[#933d3d] hover:shadow-[0_12px_24px_-10px_rgba(175,75,75,0.7)] disabled:opacity-60 ${SHINE}`,
        ghost: "lift text-label hover:bg-gray-50",
        link: "h-auto px-0 text-brand-700 underline-offset-4 transition-colors hover:underline",
      },
      size: {
        lg: "h-[60px] px-[18px] text-base",
        md: "h-12 px-4 text-sm",
        sm: "h-10 px-3 text-sm",
        icon: "size-10 rounded-[12px] border border-hairline",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
