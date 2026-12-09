import { Suspense } from "react";
import { TransactionsPage } from "@/features/transactions/transactions-page";

export default function Page() {
  // The page reads its tab, search and page from the URL, so it renders inside a Suspense boundary.
  return (
    <Suspense>
      <TransactionsPage />
    </Suspense>
  );
}
