interface UniAtlasLogoProps {
  size?: number;
  className?: string;
}

export function UniAtlasLogo({ size = 44, className }: UniAtlasLogoProps) {
  return (
    <svg
      viewBox="0 0 44 44"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="uniatlas-aurora-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="52%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="uniatlas-aurora-ring" x1="8" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id="uniatlas-spark" x1="12" y1="10" x2="33" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>

      {/* Deep Aurora Indigo emblem frame */}
      <rect x="1" y="1" width="42" height="42" rx="12" fill="url(#uniatlas-aurora-bg)" />
      <rect
        x="1.75"
        y="1.75"
        width="40.5"
        height="40.5"
        rx="11.25"
        stroke="url(#uniatlas-aurora-ring)"
        strokeOpacity="0.72"
        strokeWidth="1.5"
      />

      {/* Globe meridian & latitude lines */}
      <g className="logo-meridian-ring">
        <circle cx="22" cy="22" r="13.5" stroke="url(#uniatlas-aurora-ring)" strokeWidth="1.65" />
        <ellipse
          cx="22"
          cy="22"
          rx="6.6"
          ry="13.5"
          stroke="#38BDF8"
          strokeOpacity="0.52"
          strokeWidth="1.25"
        />
        <path
          d="M9.6 17.2C13.3 18.7 17.5 19.4 22 19.4C26.5 19.4 30.7 18.7 34.4 17.2"
          stroke="#34D399"
          strokeOpacity="0.5"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M9.6 26.8C13.3 25.3 17.5 24.6 22 24.6C26.5 24.6 30.7 25.3 34.4 26.8"
          stroke="#818CF8"
          strokeOpacity="0.5"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* 4-point compass star + directional needle */}
      <g className="logo-compass-star">
        <path
          d="M22 9.5L24.7 19.3L34.5 22L24.7 24.7L22 34.5L19.3 24.7L9.5 22L19.3 19.3L22 9.5Z"
          fill="url(#uniatlas-spark)"
        />
        <path
          d="M22 9.5L24.7 19.3L22 22V9.5Z"
          fill="#FFFFFF"
          fillOpacity="0.82"
        />
        <circle cx="22" cy="22" r="2.3" fill="#FFFFFF" />
        <circle cx="22" cy="22" r="1" fill="#1E1B4B" />
      </g>
    </svg>
  );
}
