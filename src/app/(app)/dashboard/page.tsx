import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { SetupLauncher } from "@/features/setup/setup-launcher";

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" crumbs={[{ label: "Dashboard" }]} />
      {/* Reads ?setup=1, so it must sit in a Suspense boundary with cacheComponents. */}
      <Suspense>
        <SetupLauncher />
      </Suspense>
    </>
  );
}
