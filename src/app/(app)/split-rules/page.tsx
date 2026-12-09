import { Suspense } from "react";
import { SplitRulesPage } from "@/features/split-rules/split-rules-page";

export default function Page() {
  // Filter, search and page live in the URL, so the page renders inside a Suspense boundary.
  return (
    <Suspense>
      <SplitRulesPage />
    </Suspense>
  );
}
