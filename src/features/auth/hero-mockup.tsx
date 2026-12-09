import Image from "next/image";

/**
 * Figma "MacBook #13" (6239:53822), exported from the 801px hero frame:
 * 1360×801 with transparency. The laptop itself occupies x 190→1360, y 169→801.
 *
 * - xl (≥1280px): positioned exactly as in Figma — x=80, y=0 inside the hero.
 * - Below xl: flows under the headline, cropped to the laptop so it stays large.
 */
const SRC = "/landing/mockup.png";
const W = 1360;
const H = 801;
const CROP = { x: 190, y: 169 }; // where the laptop starts inside the export
const CROP_W = W - CROP.x; // 1170
const CROP_H = H - CROP.y; // 632

export function HeroMockup() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute left-[80px] top-0 hidden h-[801px] w-[1360px] xl:block">
        <Image src={SRC} alt="" width={W} height={H} priority sizes="1360px" className="size-full" />
      </div>

      <div
        aria-hidden
        className="pointer-events-none relative mx-auto w-full max-w-[900px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_78%,transparent)] xl:hidden"
        style={{ aspectRatio: `${CROP_W} / ${CROP_H}` }}
      >
        <Image
          src={SRC}
          alt=""
          width={W}
          height={H}
          sizes="(min-width: 900px) 1046px, 116vw"
          className="absolute max-w-none"
          style={{
            width: `${(W / CROP_W) * 100}%`,
            left: `${(-CROP.x / CROP_W) * 100}%`,
            top: `${(-CROP.y / CROP_H) * 100}%`,
          }}
        />
      </div>
    </>
  );
}
