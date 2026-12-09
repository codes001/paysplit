import { Check } from "lucide-react";

/** Figma success badge: black→blue gradient disc with a check, over soft radiating rays. */
export function CelebrationBadge() {
  return (
    <div className="relative grid h-40 w-full place-items-center overflow-hidden" aria-hidden>
      <div className="absolute size-[420px] rounded-full bg-[repeating-conic-gradient(from_0deg,#f5f5f5_0deg_12deg,transparent_12deg_26deg)] [mask-image:radial-gradient(circle,black_30%,transparent_70%)]" />
      <div className="relative grid size-[120px] place-items-center rounded-full bg-gradient-to-b from-black to-brand-500">
        <Check className="size-14 text-white" strokeWidth={3.5} />
      </div>
    </div>
  );
}
