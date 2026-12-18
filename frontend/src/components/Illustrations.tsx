/** Original inline SVG illustrations strictly using CropMining palette tokens. */

export function SoilCrossSectionSvg({ className = "w-20 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="8" y="14" width="80" height="68" rx="14" fill="#F6F3EA" stroke="#5E5540" strokeWidth="2" />
      {/* Topsoil N layer */}
      <path d="M10 34C24 30 38 38 52 34C66 30 76 35 86 33V48H10V34Z" fill="#6DB33F" fillOpacity="0.28" />
      {/* Midsoil P layer */}
      <path d="M10 48H86V63H10V48Z" fill="#F5A623" fillOpacity="0.28" />
      {/* Subsoil K layer */}
      <path d="M10 63H86V70C86 76.6 80.6 82 74 82H22C15.4 82 10 76.6 10 70V63Z" fill="#5E5540" fillOpacity="0.22" />
      {/* Sprout emerging */}
      <path d="M48 34V18" stroke="#6DB33F" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M48 22C42 18 37 21 37 26C42 27 46 25 48 22Z" fill="#6DB33F" />
      <path d="M48 20C54 16 59 19 59 24C54 25 50 23 48 20Z" fill="#F5A623" />
      {/* Layer labels */}
      <text x="18" y="44" fill="#5E5540" fontSize="9" fontWeight="700">N</text>
      <text x="18" y="59" fill="#5E5540" fontSize="9" fontWeight="700">P</text>
      <text x="18" y="74" fill="#5E5540" fontSize="9" fontWeight="700">K</text>
      {/* Soil mineral dots */}
      <circle cx="62" cy="55" r="2" fill="#5E5540" fillOpacity="0.45" />
      <circle cx="71" cy="71" r="2.2" fill="#5E5540" fillOpacity="0.45" />
      <circle cx="46" cy="72" r="1.8" fill="#5E5540" fillOpacity="0.45" />
    </svg>
  );
}

export function WeatherIconsSvg({ className = "w-20 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="8" y="14" width="80" height="68" rx="14" fill="#F6F3EA" stroke="#5E5540" strokeWidth="2" />
      {/* Thermometer (left) */}
      <rect x="24" y="26" width="8" height="32" rx="4" fill="#FFFFFF" stroke="#5E5540" strokeWidth="2" />
      <circle cx="28" cy="61" r="7" fill="#F5A623" stroke="#5E5540" strokeWidth="2" />
      <rect x="26.5" y="38" width="3" height="20" rx="1.5" fill="#F5A623" />
      {/* Raindrop (center) */}
      <path
        d="M50 26C50 26 40 40 40 48C40 53.5 44.5 58 50 58C55.5 58 60 53.5 60 48C60 40 50 26 50 26Z"
        fill="#6DB33F"
        fillOpacity="0.25"
        stroke="#5E5540"
        strokeWidth="2"
      />
      <path d="M46 49C46 51.5 47.8 53.5 50 54" stroke="#6DB33F" strokeWidth="2" strokeLinecap="round" />
      {/* Humidity wave lines (right) */}
      <path d="M66 35C69 32 73 32 76 35" stroke="#5E5540" strokeWidth="2" strokeLinecap="round" />
      <path d="M64 45C68 41 74 41 78 45" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" />
      <path d="M66 55C69 52 73 52 76 55" stroke="#6DB33F" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function GrowingPlantSvg({ className = "w-20 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="8" y="14" width="80" height="68" rx="14" fill="#F6F3EA" stroke="#5E5540" strokeWidth="2" />
      {/* Soil mound */}
      <path d="M22 72C29 61 67 61 74 72H22Z" fill="#5E5540" />
      {/* Main stem */}
      <path d="M48 64V30" stroke="#6DB33F" strokeWidth="3" strokeLinecap="round" />
      {/* Left leaf */}
      <path
        d="M48 52C36 52 29 44 30 35C39 35 47 42 48 52Z"
        fill="#6DB33F"
      />
      {/* Top center leaf */}
      <path
        d="M48 34C43 24 46 18 52 17C56 23 54 30 48 34Z"
        fill="#F5A623"
      />
      {/* Right leaf */}
      <path
        d="M48 47C59 45 66 38 66 30C57 31 50 38 48 47Z"
        fill="#F5A623"
        fillOpacity="0.9"
      />
    </svg>
  );
}
