import Image from "next/image";

/**
 * Figma "MacBook #13" (6239:53822), exported from the 801px hero frame:
 * 1360×801 with transparency, placed at x=80, y=0. The frame clips at the
 * hero's right and bottom edges, so the export already carries the laptop's offset.
 */
export function HeroMockup() {
  return (
    <div aria-hidden className="pointer-events-none absolute left-[80px] top-0 hidden h-[801px] w-[1360px] lg:block">
      <Image src="/landing/mockup.png" alt="" width={1360} height={801} priority sizes="1360px" className="size-full" />
    </div>
  );
}
