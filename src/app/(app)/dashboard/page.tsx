import { Suspense } from "react";
import { Dashboard } from "@/features/dashboard/dashboard";
import { SetupLauncher } from "@/features/setup/setup-launcher";

export default function DashboardPage() {
  return (
    <>
      <Dashboard />
      {/* Reads ?setup=1, so it must sit in a Suspense boundary with cacheComponents. */}
      <Suspense>
        <SetupLauncher />
      </Suspense>
    </>
  );
}
