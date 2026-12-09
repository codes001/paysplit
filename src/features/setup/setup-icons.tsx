import { useId, type SVGProps } from "react";

/**
 * Solid icons from the setup modal's stepper (Figma setup-1…4). Cut-outs
 * (the "$", document lines, gaps in the ring) are SVG masks, so the icon is
 * one colour (currentColor) on any tile background.
 */
type IconProps = SVGProps<SVGSVGElement>;

const base = (props: IconProps) => ({
  viewBox: "0 0 24 24",
  fill: "currentColor",
  "aria-hidden": true as const,
  focusable: false as const,
  ...props,
});

export function BriefcaseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 6V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1h3a3 3 0 0 1 3 3v2.4a1 1 0 0 1-.62.92L15 14.6V14a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v.6l-5.38-2.28A1 1 0 0 1 3 11.4V9a3 3 0 0 1 3-3h3Zm2-1v1h2V5h-2Z" />
      <path d="M3 14.25 9 16.8v.2a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-.2l6-2.55V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-3.75Z" />
      <rect x="10.5" y="14" width="3" height="3" rx=".6" />
    </svg>
  );
}

export function MoneyBagIcon(props: IconProps) {
  const id = useId();
  return (
    <svg {...base(props)}>
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        <path
          d="M12 11.6v7M13.7 13c-.3-.45-.95-.75-1.7-.75-.95 0-1.7.5-1.7 1.15 0 1.6 3.4.8 3.4 2.4 0 .65-.75 1.15-1.7 1.15-.8 0-1.45-.3-1.75-.8"
          fill="none"
          stroke="#000"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </mask>
      <g mask={`url(#${id})`}>
        <path d="M6.2 9.5h11.6a2.2 2.2 0 0 1 2.2 2.2V18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6.3a2.2 2.2 0 0 1 2.2-2.2Z" />
      </g>
      <path d="M7.6 8.6 9.5 4.9a1.6 1.6 0 0 1 1.43-.88h1.4L10.1 8.6H7.6Zm4.1 0 2.3-4.6h.2a1.6 1.6 0 0 1 1.42.86l1.95 3.74H11.7Z" />
    </svg>
  );
}

export function DocumentIcon(props: IconProps) {
  const id = useId();
  return (
    <svg {...base(props)}>
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        <path d="M8.5 13.5h5M8.5 16.5h3" stroke="#000" strokeWidth="1.5" strokeLinecap="round" />
      </mask>
      <path
        mask={`url(#${id})`}
        d="M7 3h6.2v3.8A2.2 2.2 0 0 0 15.4 9H20v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"
      />
      <path d="M14.7 3.3 19.7 8.3h-4.1a.9.9 0 0 1-.9-.9V3.3Z" />
    </svg>
  );
}

export function RulesIcon(props: IconProps) {
  const id = useId();
  const dots = [
    [12, 5.2],
    [5.6, 16.4],
    [18.4, 16.4],
  ] as const;
  return (
    <svg {...base(props)}>
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        {dots.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.7" fill="#000" />
        ))}
      </mask>
      <circle cx="12" cy="12.7" r="7.4" fill="none" stroke="currentColor" strokeWidth="1.6" mask={`url(#${id})`} />
      {dots.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.3" />
      ))}
    </svg>
  );
}

/** "Send to Beneficiary" card icon: a small group of people. */
export function PeopleIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="7.5" cy="7" r="2.6" />
      <circle cx="16.5" cy="7" r="2.6" />
      <path d="M3 13.4c0-1.3 1.05-2.4 2.4-2.4h4.2a2.4 2.4 0 0 1 1.2.32A4.5 4.5 0 0 0 8.3 15H4.6A1.6 1.6 0 0 1 3 13.4Zm18 0c0-1.3-1.05-2.4-2.4-2.4h-4.2a2.4 2.4 0 0 0-1.2.32A4.5 4.5 0 0 1 15.7 15h3.7a1.6 1.6 0 0 0 1.6-1.6Z" />
      <circle cx="12" cy="13.6" r="2.7" />
      <path d="M7.5 20.2c0-1.6 1.3-2.9 2.9-2.9h3.2c1.6 0 2.9 1.3 2.9 2.9v.3a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-.3Z" />
    </svg>
  );
}
