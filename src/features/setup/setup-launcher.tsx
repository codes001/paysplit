"use client";

import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { SetupWizard } from "./setup-wizard";

/** Drops `?setup` from the URL in place (no server round trip), like the auth modals. */
function closeSetupUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("setup");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/** Opens the setup checklist modal on `/dashboard?setup=1` (the "Identity Approved" button links here). */
export function SetupLauncher() {
  const open = useSearchParams().get("setup") === "1";
  return (
    <SetupWizard
      open={open}
      onClose={closeSetupUrl}
      onComplete={() => {
        closeSetupUrl();
        toast.success("Setup complete. Your salary partitions are live.");
      }}
    />
  );
}

/** Link target for "Complete setup" entry points elsewhere in the app. */
export function openSetup() {
  const url = new URL(window.location.href);
  url.searchParams.set("setup", "1");
  window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
}
