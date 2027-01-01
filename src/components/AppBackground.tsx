interface AppBackgroundProps {
  variant?: 'app' | 'auth';
}

/**
 * Subtle, theme-reactive ambient background evoking personal finance & daily planning:
 * dot-ledger grid, rising progression curves, and circular goal/chart arcs.
 */
export function AppBackground({ variant = 'app' }: AppBackgroundProps) {
  const isAuth = variant === 'auth';
  const lineColor = isAuth ? 'rgba(255, 255, 255, 0.14)' : 'var(--navy)';
  const accentColor = isAuth ? 'rgba(255, 255, 255, 0.18)' : 'var(--bar-rev)';
  const gridOpacity = isAuth ? 0.12 : 0.08;
  const motifOpacity = isAuth ? 0.85 : 0.065;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Soft ledger dot grid */}
      <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id={`ledger-dots-${variant}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.5" cy="1.5" r="1.2" fill={lineColor} fillOpacity={gridOpacity} />
          </pattern>
          <radialGradient id={`fade-mask-${variant}`} cx="50%" cy="40%" r="72%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0.18" />
          </radialGradient>
          <mask id={`grid-mask-${variant}`}>
            <rect width="100%" height="100%" fill={`url(#fade-mask-${variant})`} />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#ledger-dots-${variant})`}
          mask={`url(#grid-mask-${variant})`}
        />
      </svg>

      {/* Finance & planning geometric vector motifs */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        style={{ opacity: motifOpacity }}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Top-right goal progress rings */}
        <g fill="none" stroke={lineColor}>
          <circle cx="1290" cy="150" r="190" strokeWidth="1.8" strokeDasharray="10 12" />
          <circle cx="1290" cy="150" r="142" strokeWidth="1.6" />
          <path
            d="M 1290 52 A 98 98 0 1 1 1205 198"
            stroke={accentColor}
            strokeWidth="8"
            strokeLinecap="round"
          />
        </g>

        {/* Bottom-left financial growth curves */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M -60 760 C 160 720, 290 610, 470 630 C 660 652, 810 470, 1020 490 C 1185 505, 1300 390, 1510 340"
            stroke={lineColor}
            strokeWidth="2.4"
          />
          <path
            d="M -40 830 C 190 790, 340 710, 560 735 C 760 758, 920 585, 1130 600 C 1275 610, 1375 510, 1510 465"
            stroke={accentColor}
            strokeWidth="1.8"
            strokeDasharray="6 10"
          />
        </g>

        {/* Minimalist rising savings bars (bottom right) */}
        <g fill={lineColor}>
          <rect x="1150" y="760" width="22" height="150" rx="11" fillOpacity="0.45" />
          <rect x="1186" y="720" width="22" height="190" rx="11" fillOpacity="0.6" />
          <rect x="1222" y="665" width="22" height="245" rx="11" fillOpacity="0.75" />
          <rect x="1258" y="610" width="22" height="300" rx="11" fillOpacity="0.9" />
          <rect x="1294" y="545" width="22" height="365" rx="11" fillOpacity="0.55" />
        </g>

        {/* Soft circular coin / planning tokens (left side) */}
        <g fill="none" stroke={accentColor} strokeWidth="2">
          <circle cx="135" cy="210" r="56" />
          <circle cx="135" cy="210" r="38" strokeDasharray="5 7" />
          <circle cx="215" cy="295" r="26" />
        </g>

        {/* Subtle checklist / planner lines (left lower) */}
        <g stroke={lineColor} strokeWidth="2" strokeLinecap="round">
          <rect x="76" y="468" width="16" height="16" rx="4" fill="none" />
          <path d="M 80 476 L 83 479 L 89 472.5" fill="none" />
          <line x1="106" y1="476" x2="188" y2="476" />

          <rect x="76" y="502" width="16" height="16" rx="4" fill="none" />
          <path d="M 80 510 L 83 513 L 89 506.5" fill="none" />
          <line x1="106" y1="510" x2="164" y2="510" />

          <rect x="76" y="536" width="16" height="16" rx="4" fill="none" />
          <line x1="106" y1="544" x2="198" y2="544" />
        </g>

        {/* Small upward sparkline arrow icon above bars */}
        <path
          d="M 1142 706 L 1198 656 L 1236 680 L 1318 518 M 1298 524 L 1318 518 L 1322 539"
          fill="none"
          stroke={accentColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
