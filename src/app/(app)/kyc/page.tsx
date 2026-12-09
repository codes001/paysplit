import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { KycFlow } from "@/features/kyc/kyc-flow";

export const metadata: Metadata = { title: "Complete KYC" };

export default function KycPage() {
  return (
    <>
      <PageHeader title="Complete KYC" crumbs={[{ href: "/dashboard", label: "Dashboard" }, { label: "Onboarding" }]} />
      <KycFlow />
    </>
  );
}
