"use client";

import { Eye, EyeOff } from "lucide-react";
import {
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

/**
 * Field wires label, hint and error to its control with ids and
 * aria-describedby / aria-invalid, so every form is labelled for screen readers.
 */
type FieldProps = {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactElement<Record<string, unknown>>;
};

export function Field({ label, error, hint, required, className, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-label">
        {label}
        {required && (
          <span className="text-danger" aria-hidden>
            {" "}
            *
          </span>
        )}
      </label>
      {isValidElement(children) &&
        cloneElement(children, {
          id,
          "aria-describedby": describedBy,
          "aria-invalid": error ? true : undefined,
          "aria-required": required || undefined,
        })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const control =
  "w-full rounded-[12px] border border-field bg-white px-3.5 text-base text-ink shadow-[var(--shadow-xs)] placeholder:text-placeholder transition-colors focus:border-brand-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:bg-gray-50 disabled:text-gray-600 aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:ring-danger-bg";

type Size = { fieldSize?: "lg" | "md" };
const height = (s: Size["fieldSize"]) => (s === "lg" ? "h-[60px]" : "h-12");

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Size & { prefix?: ReactNode }>(
  ({ className, fieldSize = "md", prefix, ...props }, ref) =>
    prefix ? (
      <div className={cn(control, height(fieldSize), "flex items-center gap-2 focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-100", className)}>
        <span className="shrink-0 text-gray-700">{prefix}</span>
        <input ref={ref} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-placeholder" {...props} />
      </div>
    ) : (
      <input ref={ref} className={cn(control, height(fieldSize), className)} {...props} />
    ),
);
Input.displayName = "Input";

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Size>(
  ({ className, fieldSize = "md", ...props }, ref) => {
    const [show, setShow] = useState(false);
    return (
      <div className="relative">
        <input
          ref={ref}
          type={show ? "text" : "password"}
          className={cn(control, height(fieldSize), "pr-12", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-gray-700 hover:bg-gray-50"
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
        >
          {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Size>(
  ({ className, fieldSize = "md", children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        control,
        height(fieldSize),
        "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 fill=%22none%22 stroke=%22%23475467%22 stroke-width=%221.5%22><path d=%22m5 8 5 5 5-5%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-10",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(control, "min-h-24 py-3", className)} {...props} />,
);
Textarea.displayName = "Textarea";

export function Checkbox({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <input id={id} type="checkbox" className="size-4 rounded border-field accent-brand-650" {...props} />
      <label htmlFor={id} className="text-sm font-medium text-label">
        {label}
      </label>
    </div>
  );
}
