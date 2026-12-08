import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

// Figma "Component 1": primary / hovered / inactive / outline / text link; large 56–60px, small 48px.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-medium transition-colors disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "bg-brand-650 text-white shadow-[var(--shadow-xs)] hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-200 disabled:text-white",
        outline:
          "border border-brand-650 bg-white text-brand-700 hover:bg-brand-50 disabled:border-gray-200 disabled:text-gray-500",
        secondary:
          "border border-field bg-white text-label shadow-[var(--shadow-xs)] hover:bg-gray-50 disabled:text-gray-500",
        danger: "bg-danger text-white hover:bg-[#933d3d] disabled:opacity-60",
        ghost: "text-label hover:bg-gray-50",
        link: "h-auto px-0 text-brand-700 underline-offset-4 hover:underline",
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
