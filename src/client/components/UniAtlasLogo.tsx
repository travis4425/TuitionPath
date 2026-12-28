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
        <linearGradient id="uniatlas-navy" x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#163561" />
          <stop offset="100%" stopColor="#08172D" />
        </linearGradient>
        <linearGradient id="uniatlas-gold" x1="12" y1="10" x2="33" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Deep Navy geometric emblem frame */}
      <rect x="1" y="1" width="42" height="42" rx="11" fill="url(#uniatlas-navy)" />
      <rect
        x="1.75"
        y="1.75"
        width="40.5"
        height="40.5"
        rx="10.25"
        stroke="url(#uniatlas-gold)"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />

      {/* Globe meridian & latitude lines */}
      <g className="logo-meridian-ring">
        <circle cx="22" cy="22" r="13.5" stroke="url(#uniatlas-gold)" strokeWidth="1.6" />
        <ellipse
          cx="22"
          cy="22"
          rx="6.6"
          ry="13.5"
          stroke="#FBBF24"
          strokeOpacity="0.48"
          strokeWidth="1.25"
        />
        <path
          d="M9.6 17.2C13.3 18.7 17.5 19.4 22 19.4C26.5 19.4 30.7 18.7 34.4 17.2"
          stroke="#FBBF24"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M9.6 26.8C13.3 25.3 17.5 24.6 22 24.6C26.5 24.6 30.7 25.3 34.4 26.8"
          stroke="#FBBF24"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* 4-point compass star + directional needle */}
      <g className="logo-compass-star">
        <path
          d="M22 9.5L24.7 19.3L34.5 22L24.7 24.7L22 34.5L19.3 24.7L9.5 22L19.3 19.3L22 9.5Z"
          fill="url(#uniatlas-gold)"
        />
        <path
          d="M22 9.5L24.7 19.3L22 22V9.5Z"
          fill="#FEF3C7"
          fillOpacity="0.72"
        />
        <circle cx="22" cy="22" r="2.2" fill="#FFFFFF" />
        <circle cx="22" cy="22" r="0.9" fill="#0B1F3A" />
      </g>
    </svg>
  );
}
