/** Two overlapping rounded squares (design's copy icon): green in the profile card, black on beneficiary detail. */
export function CopyIcon({ color = "#0f9523", className = "size-6" }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="8" y="2" width="14" height="14" rx="4" fill={color} />
      <rect x="2" y="8" width="14" height="14" rx="4" fill={color} stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}
