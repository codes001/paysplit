"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLoader } from "@/components/brand/brand-loader";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { auth } from "@/lib/api/endpoints";

/**
 * Signs the user out after 15 minutes without activity, with a one-minute
 * warning first. Activity in any open tab counts (shared via localStorage).
 */
const IDLE_MS = 15 * 60_000;
const WARN_MS = 60_000;
const STORAGE_KEY = "ps:last-activity";
const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

function readLast(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || Date.now();
  } catch {
    return Date.now();
  }
}

export function IdleGuard() {
  const router = useRouter();
  const qc = useQueryClient();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const last = useRef(0);
  const signingOut = useRef(false);
  const warning = useRef(false);
  useEffect(() => {
    warning.current = secondsLeft !== null;
  }, [secondsLeft]);

  const touch = useCallback(() => {
    last.current = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, String(last.current));
    } catch {
      /* storage unavailable (private mode): this tab still tracks itself */
    }
  }, []);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setLeaving(true);
    await auth.logout().catch(() => {});
    qc.clear();
    router.replace("/?auth=login&reason=idle");
  }, [qc, router]);

  useEffect(() => {
    touch();
    let throttled = 0;
    const onActivity = () => {
      // While the warning is open, only the explicit button keeps the session.
      if (warning.current) return;
      const t = Date.now();
      if (t - throttled > 5_000) {
        throttled = t;
        touch();
      }
    };
    EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const tick = setInterval(() => {
      const idle = Date.now() - Math.max(last.current, readLast());
      if (idle >= IDLE_MS) signOut();
      else if (idle >= IDLE_MS - WARN_MS) setSecondsLeft(Math.ceil((IDLE_MS - idle) / 1000));
      else setSecondsLeft(null);
    }, 1_000);
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      clearInterval(tick);
    };
  }, [touch, signOut]);

  if (leaving) return <BrandLoader variant="overlay" label="Signing you out" />;
  return (
    <Modal
      open={secondsLeft !== null}
      onOpenChange={(o) => {
        if (!o) {
          touch();
          setSecondsLeft(null);
        }
      }}
      align="start"
      className="max-w-[420px]"
      title="Are you still there?"
      description={
        <span aria-live="polite">
          For your security, you&apos;ll be signed out in <strong className="tabular-nums">{secondsLeft ?? 0}s</strong> because
          you&apos;ve been inactive.
        </span>
      }
    >
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={signOut}>
          Sign out
        </Button>
        <Button
          className="flex-1"
          data-autofocus
          onClick={() => {
            touch();
            setSecondsLeft(null);
          }}
        >
          Stay signed in
        </Button>
      </div>
    </Modal>
  );
}
