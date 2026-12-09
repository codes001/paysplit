import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/** Shared loading / empty / error building blocks so every screen handles all states the same way. */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-gray-100", className)} />;
}

/** Wrap skeleton groups so screen readers hear one "Loading" instead of nothing. */
export function LoadingRegion({ label = "Loading", children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-10 text-center", className)}>
      <div className="mb-1 text-gray-500" aria-hidden>
        {icon ?? <Inbox className="size-8" />}
      </div>
      <p className="font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
}) {
  const network = error instanceof ApiError && error.isNetwork;
  const message =
    error instanceof ApiError ? error.message : "Something went wrong while loading this. Please try again.";
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-2 px-6 py-10 text-center", className)}>
      <div className="mb-1 text-danger" aria-hidden>
        {network ? <WifiOff className="size-8" /> : <AlertTriangle className="size-8" />}
      </div>
      <p className="font-medium text-ink">{title ?? (network ? "Connection problem" : "Couldn't load this")}</p>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden /> Try again
        </Button>
      )}
    </div>
  );
}

/** Shown while an action is rate-limited; counts down to when it unlocks. */
export function RateLimitNotice({ secondsLeft }: { secondsLeft: number }) {
  if (secondsLeft <= 0) return null;
  const h = Math.floor(secondsLeft / 3600);
  const m = Math.floor((secondsLeft % 3600) / 60);
  const s = String(secondsLeft % 60).padStart(2, "0");
  const time = h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
  return (
    <div role="status" className="flex items-start gap-2 rounded-[12px] bg-warning-bg px-3.5 py-3 text-sm text-warning">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        Too many attempts. For your security, try again in{" "}
        <span className="font-semibold tabular-nums">{time}</span>.
      </span>
    </div>
  );
}

/** Inline banner for form-level errors. Rate-limit errors are shown by RateLimitNotice instead. */
export function FormError({ error }: { error: unknown }) {
  if (!error || (error instanceof ApiError && error.isRateLimited)) return null;
  const message = error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
  return (
    <div role="alert" className="flex items-start gap-2 rounded-[12px] bg-danger-bg px-3.5 py-3 text-sm text-danger">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}
