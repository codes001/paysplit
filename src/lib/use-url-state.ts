"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * Query-string state (tab, page, search, open item) that survives reloads and
 * can be shared. Updates the URL in place (History API), so there's no server
 * round trip; Next keeps `useSearchParams` in sync.
 */
export function useUrlState() {
  const params = useSearchParams();
  const get = useCallback((key: string, fallback = "") => params.get(key) ?? fallback, [params]);
  const set = useCallback((patch: Record<string, string | number | null | undefined>, mode: "replace" | "push" = "replace") => {
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "") url.searchParams.delete(k);
      else url.searchParams.set(k, String(v));
    }
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);
  return { get, set };
}
