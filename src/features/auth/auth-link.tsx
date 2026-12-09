"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { openAuth, type AuthStep } from "./auth-url";

/**
 * A real link to /?auth=<step> (works without JS, can be opened in a new tab),
 * enhanced to open the modal in place with no navigation.
 */
export function AuthLink({ step, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { step: AuthStep }) {
  return (
    <a
      href={`/?auth=${step}`}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        // Let modifier-clicks (new tab/window) behave like normal links.
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        openAuth(step);
      }}
      {...props}
    />
  );
}
