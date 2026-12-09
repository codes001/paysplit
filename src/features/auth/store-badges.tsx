"use client";

import { siApple, siGoogleplay } from "simple-icons";
import { toast } from "sonner";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";

/** Figma "Download our Mobile App" (6239:53833): App Store + Google Play badges. */
const BADGES = [
  { id: "app-store", label: "App Store", icon: siApple, iconSize: 28, className: "w-[178px] px-5" },
  { id: "google-play", label: "Google play", icon: siGoogleplay, iconSize: 24, className: "w-[173px] px-2.5" },
];

export function StoreBadges() {
  return (
    <div className="flex flex-wrap gap-2">
      {BADGES.map((b) => (
        <button
          key={b.id}
          type="button"
          // The mobile app ships separately; there's no store listing to link to yet.
          onClick={() => toast.info("The PaySplit mobile app is coming soon.")}
          aria-label={`Download on the ${b.label} (coming soon)`}
          className={`flex items-center justify-center gap-1.5 rounded-[20px] bg-[#121212] py-2.5 text-left font-[Poppins,sans-serif] hover:bg-[#1c1c1c] ${b.className}`}
        >
          <svg viewBox="0 0 24 24" width={b.iconSize} height={b.iconSize} fill="white" aria-hidden focusable="false">
            <path d={b.icon.path} />
          </svg>
          <span className="flex w-[100px] flex-col">
            <span className="text-[11px] leading-[1.3] text-[#b3b3b3]">Download on the</span>
            <span className="text-base font-medium leading-[1.5] text-white">{b.label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
