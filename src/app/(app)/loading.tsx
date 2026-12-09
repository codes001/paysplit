import { BrandLoader } from "@/components/brand/brand-loader";

/** Shown inside the app shell while a signed-in page loads. */
export default function Loading() {
  return <BrandLoader label="Loading" />;
}
