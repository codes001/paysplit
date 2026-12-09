import { Suspense } from "react";
import { BeneficiaryDetail } from "@/features/destinations/beneficiary-detail";

export default function Page() {
  return (
    <Suspense>
      <BeneficiaryDetail />
    </Suspense>
  );
}
