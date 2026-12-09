import { Suspense } from "react";
import { DestinationsPage } from "@/features/destinations/destinations-page";

export default function Page() {
  // Tab, filter, search and page live in the URL, so the page renders inside a Suspense boundary.
  return (
    <Suspense>
      <DestinationsPage />
    </Suspense>
  );
}
