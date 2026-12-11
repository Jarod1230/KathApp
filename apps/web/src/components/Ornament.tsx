import type { SVGProps } from 'react';

/**
 * The app's own image language: geometric line work drawn for this project
 * (GPL-3.0 like the code). No photographs and no depictions of saints, so
 * nothing on the page claims to show what a person or an event looked like.
 * Every ornament is decorative and hidden from assistive technology.
 */

type Svg = SVGProps<SVGSVGElement>;

const decorative = { 'aria-hidden': true, focusable: false } as const;

/**
 * A rose window built from pure geometry: concentric rings, twelve
 * overlapping petals and a twelve-point inner star.
 */
export function RoseWindow({ className, ...rest }: Svg) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg
      viewBox="-100 -100 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      {...decorative}
      {...rest}
    >
      <circle r="98" strokeWidth="0.6" />
      <circle r="92" strokeWidth="0.35" />
      <circle r="70" strokeWidth="0.5" />
      <circle r="30" strokeWidth="0.5" />
      <circle r="10" strokeWidth="0.5" />
      {spokes.map((deg) => (
        <line
          key={`s${deg}`}
          x1="0"
          y1="-70"
          x2="0"
          y2="-92"
          strokeWidth="0.35"
          transform={`rotate(${deg})`}
        />
      ))}
      {petals.map((deg) => (
        <g key={`p${deg}`} transform={`rotate(${deg})`}>
          <circle cx="0" cy="-50" r="20" strokeWidth="0.5" />
          <circle cx="0" cy="-81" r="7" strokeWidth="0.45" />
          <path d="M0 -30 L6 -50 L0 -70 L-6 -50 Z" strokeWidth="0.4" />
        </g>
      ))}
      {petals.map((deg) => (
        <line
          key={`r${deg}`}
          x1="0"
          y1="-10"
          x2="0"
          y2="-30"
          strokeWidth="0.45"
          transform={`rotate(${deg + 15})`}
        />
      ))}
    </svg>
  );
}

/** The wordmark's sign: a four-pointed star inside a ring. */
export function Emblem({ className, ...rest }: Svg) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} {...decorative} {...rest}>
      <circle cx="16" cy="16" r="14.5" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="0.6" opacity="0.6" />
      <path
        d="M16 4.5 L18 14 L27.5 16 L18 18 L16 27.5 L14 18 L4.5 16 L14 14 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** A small divider: rule, lozenge, rule. */
export function Fleuron({ className, ...rest }: Svg) {
  return (
    <svg viewBox="0 0 120 12" fill="none" className={className} {...decorative} {...rest}>
      <line x1="0" y1="6" x2="48" y2="6" stroke="currentColor" strokeWidth="0.8" />
      <line x1="72" y1="6" x2="120" y2="6" stroke="currentColor" strokeWidth="0.8" />
      <path d="M60 0.5 L65.5 6 L60 11.5 L54.5 6 Z" fill="currentColor" />
      <circle cx="51" cy="6" r="1.2" fill="currentColor" />
      <circle cx="69" cy="6" r="1.2" fill="currentColor" />
    </svg>
  );
}

/** A pointed arch, used as a frame behind initials in the saint directory. */
export function ArchFrame({ className, ...rest }: Svg) {
  return (
    <svg viewBox="0 0 80 100" fill="none" className={className} {...decorative} {...rest}>
      <path
        d="M4 98 V42 C4 20 20 6 40 2 C60 6 76 20 76 42 V98 Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M10 98 V44 C10 25 23 13 40 9 C57 13 70 25 70 44 V98"
        stroke="currentColor"
        strokeWidth="0.6"
        opacity="0.6"
      />
    </svg>
  );
}

/* ---------- Icons (24px grid, 1.6 stroke) ---------- */

function Icon({ children, className, ...rest }: Svg) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? 'h-5 w-5'}
      {...decorative}
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconMap = (p: Svg) => (
  <Icon {...p}>
    <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" />
    <path d="M9 4v14M15 6v14" />
  </Icon>
);

export const IconPin = (p: Svg) => (
  <Icon {...p}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.3" />
  </Icon>
);

export const IconCalendar = (p: Svg) => (
  <Icon {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Icon>
);

export const IconSearch = (p: Svg) => (
  <Icon {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 5 5" />
  </Icon>
);

export const IconBook = (p: Svg) => (
  <Icon {...p}>
    <path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5v-13Z" />
    <path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5v-13Z" />
  </Icon>
);

export const IconHalo = (p: Svg) => (
  <Icon {...p}>
    <ellipse cx="12" cy="5" rx="5" ry="1.8" />
    <circle cx="12" cy="11" r="3.2" />
    <path d="M5.5 21c.6-3.6 3.2-6 6.5-6s5.9 2.4 6.5 6" />
  </Icon>
);

export const IconQuill = (p: Svg) => (
  <Icon {...p}>
    <path d="M20 4c-7 0-12 5-13 13l-2 3" />
    <path d="M20 4c0 7-5 11-12 12" />
    <path d="M11 12h4" />
  </Icon>
);

export const IconSeal = (p: Svg) => (
  <Icon {...p}>
    <circle cx="12" cy="10" r="6" />
    <path d="m9 15-1.5 6L12 19l4.5 2L15 15" />
    <path d="m9.5 10 1.7 1.7L14.5 8.5" />
  </Icon>
);

export const IconArrowRight = (p: Svg) => (
  <Icon {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

export const IconMenu = (p: Svg) => (
  <Icon {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);

export const IconClose = (p: Svg) => (
  <Icon {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);

export const IconSun = (p: Svg) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Icon>
);

export const IconMoon = (p: Svg) => (
  <Icon {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </Icon>
);

export const IconMonitor = (p: Svg) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Icon>
);

export const IconList = (p: Svg) => (
  <Icon {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="0.9" fill="currentColor" />
    <circle cx="4.5" cy="12" r="0.9" fill="currentColor" />
    <circle cx="4.5" cy="18" r="0.9" fill="currentColor" />
  </Icon>
);
