"use client";

import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "./api/client";

/**
 * useMutation for actions that must not run twice (KYC submissions, money moves).
 *
 * - Idempotency: one key per user intent. Retrying the *same* input reuses the key
 *   (the BFF replays the first result instead of calling the API again); changing
 *   the input, or succeeding, starts a new intent.
 * - Concurrency: a second call while one is in flight is ignored.
 * - Rate limits come from the backend: when it answers 429 with Retry-After,
 *   this exposes a live countdown so the form can disable its submit button.
 */
export function useSafeMutation<TData, TVars>(
  fn: (vars: TVars, idempotencyKey: string) => Promise<TData>,
  options: Omit<UseMutationOptions<TData, unknown, TVars>, "mutationFn"> = {},
) {
  const intent = useRef<{ key: string; fingerprint: string } | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const secondsLeft = useCountdown(lockedUntil);

  const m = useMutation<TData, unknown, TVars>({
    ...options,
    mutationFn: (vars) => {
      const fingerprint = fingerprintOf(vars);
      if (!intent.current || intent.current.fingerprint !== fingerprint) {
        intent.current = { key: crypto.randomUUID(), fingerprint };
      }
      return fn(vars, intent.current.key);
    },
    onSuccess: (...args) => {
      intent.current = null;
      return options.onSuccess?.(...args);
    },
    onError: (err, ...rest) => {
      if (err instanceof ApiError && err.isRateLimited && err.retryAfterSeconds) {
        setLockedUntil(Date.now() + err.retryAfterSeconds * 1000);
      }
      return options.onError?.(err, ...rest);
    },
  });

  const locked = secondsLeft > 0;
  return {
    ...m,
    /** Ignores calls while in flight or while the backend's Retry-After hasn't passed. */
    mutate: (vars: TVars) => {
      if (m.isPending || locked) return;
      m.mutate(vars);
    },
    locked,
    secondsLeft,
  };
}

function fingerprintOf(vars: unknown): string {
  if (typeof FormData !== "undefined" && vars instanceof FormData) {
    return JSON.stringify([...vars.entries()].map(([k, v]) => [k, typeof v === "string" ? v : `${v.name}:${v.size}:${v.lastModified}`]));
  }
  try {
    return JSON.stringify(vars) ?? "";
  } catch {
    return String(Math.random());
  }
}

function useCountdown(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    // Sync immediately so the first value isn't computed from a stale clock.
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

export function formatWait(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
}
