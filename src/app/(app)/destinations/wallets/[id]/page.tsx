import { Suspense } from "react";
import { WalletDetail } from "@/features/destinations/wallet-detail";

export default function Page() {
  return (
    <Suspense>
      <WalletDetail />
    </Suspense>
  );
}
