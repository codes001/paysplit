"use client";

/**
 * Auth modals are URL-driven (?auth=login) so they can be deep-linked and the
 * route guard can redirect to them — but opening, switching and closing them
 * must not hit the server. Next.js syncs native history updates into
 * useSearchParams, so these update the URL in place with no RSC round trip.
 */

export type AuthStep =
  | "login"
  | "signup"
  | "verify"
  | "password"
  | "welcome"
  | "forgot"
  | "reset-code"
  | "reset-password";

export const AUTH_STEPS: AuthStep[] = ["login", "signup", "verify", "password", "welcome", "forgot", "reset-code", "reset-password"];

function urlWith(step: AuthStep | null): string {
  const url = new URL(window.location.href);
  if (step) url.searchParams.set("auth", step);
  else {
    url.searchParams.delete("auth");
    url.searchParams.delete("next");
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Open a modal from the page: a new history entry, so Back closes it. */
export function openAuth(step: AuthStep) {
  window.history.pushState(null, "", urlWith(step));
}

/** Move between steps or close: replace, so Back doesn't replay every step. */
export function replaceAuth(step: AuthStep | null) {
  window.history.replaceState(null, "", urlWith(step));
}
