/**
 * Custom academic & botanical SVG illustrations inspired by 4.webp,
 * rendered strictly with the provided moss/sage/forest green palettes
 * and wired with Pattern 5 — Zoom on Scroll (`data-sr-zoom`) inside clipped frames.
 */

export function HeroCrestMedallion() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-full p-1"
    >
      <div
        data-sr-zoom=""
        data-sr-zoom-min="0.93"
        data-sr-zoom-max="1.04"
        className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#A9C78B]/50 bg-gradient-to-br from-[#245A1F]/90 via-[#173D1A] to-[#0F2E12] shadow-2xl sm:h-32 sm:w-32"
      >
        <div className="absolute inset-2 rounded-full border border-dashed border-[#B5C99A]/45" />
        <svg
          viewBox="0 0 120 120"
          className="h-24 w-24 text-[#DCEBCA]"
          fill="none"
        >
          <path
            d="M32 86C22 73 21 52 31 36M88 86C98 73 99 52 89 36"
            stroke="#A9C78B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <ellipse cx="25" cy="66" rx="5" ry="2.5" transform="rotate(-35 25 66)" fill="#95bb72" />
          <ellipse cx="24" cy="52" rx="5" ry="2.5" transform="rotate(-15 24 52)" fill="#A9C78B" />
          <ellipse cx="29" cy="40" rx="5" ry="2.5" transform="rotate(15 29 40)" fill="#c7ddb5" />
          <ellipse cx="95" cy="66" rx="5" ry="2.5" transform="rotate(35 95 66)" fill="#95bb72" />
          <ellipse cx="96" cy="52" rx="5" ry="2.5" transform="rotate(15 96 52)" fill="#A9C78B" />
          <ellipse cx="91" cy="40" rx="5" ry="2.5" transform="rotate(-15 91 40)" fill="#c7ddb5" />

          <rect
            x="40"
            y="33"
            width="40"
            height="48"
            rx="6"
            fill="#DCEBCA"
            fillOpacity="0.14"
            stroke="#CFE1B9"
            strokeWidth="2"
          />
          <path
            d="M60 43v25M50 47c0 7 4 11 10 11s10-4 10-11M55 68h10"
            stroke="#DCEBCA"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="60" cy="92" r="3" fill="#A9C78B" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Compact mobile visual study banner (`md:hidden`) demonstrating
 * Pattern 5 — Zoom on Scroll ("Image grows as it passes") without taking tall phone height.
 */
export function MobileStudyZoomBanner() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-[#c7ddb5] bg-gradient-to-r from-[#ddead1] via-[#EEF3E9] to-[#CFE1B9] p-3 md:hidden"
    >
      <div
        data-sr-zoom=""
        data-sr-zoom-min="0.93"
        data-sr-zoom-max="1.03"
        className="flex items-center justify-between gap-3 rounded-xl border border-[#87ab69]/60 bg-white/85 px-3.5 py-2.5 backdrop-blur-xs"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#245A1F]">
            Interactive Curriculum
          </p>
          <p className="truncate font-serif text-sm font-bold text-[#0F2E12]">
            Read · Recall · Compete
          </p>
        </div>
        <svg viewBox="0 0 88 44" className="h-10 w-20 shrink-0" fill="none">
          <rect x="2" y="4" width="36" height="36" rx="8" fill="#0F2E12" />
          <path d="M12 16h16M12 22h12M12 28h9" stroke="#A9C78B" strokeWidth="2" strokeLinecap="round" />
          <rect x="44" y="8" width="40" height="28" rx="8" fill="#3F7A2E" />
          <path d="M56 22l5 5 11-11" stroke="#DCEBCA" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

export function StudyHeroIllustration() {
  return (
    <div
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-3xl p-2 select-none"
      aria-hidden="true"
    >
      <svg
        data-sr-zoom=""
        data-sr-zoom-min="0.91"
        data-sr-zoom-max="1.04"
        viewBox="0 0 420 300"
        className="h-auto w-full drop-shadow-xs"
      >
        <defs>
          <linearGradient id="pqBlob" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ddead1" />
            <stop offset="55%" stopColor="#CFE1B9" />
            <stop offset="100%" stopColor="#b3cf99" />
          </linearGradient>
          <linearGradient id="pqCard" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F4F7F1" />
          </linearGradient>
        </defs>

        <path
          d="M58 64C98 22 184 14 258 28C332 42 392 84 396 148C400 212 346 266 272 278C198 290 102 282 54 236C6 190 18 106 58 64Z"
          fill="url(#pqBlob)"
        />

        <path
          d="M68 92C52 80 48 58 62 46C76 58 78 78 68 92Z"
          fill="#75975e"
          opacity="0.55"
        />
        <path
          d="M358 84C372 68 388 66 396 80C384 94 368 96 358 84Z"
          fill="#6E9A47"
          opacity="0.6"
        />

        <rect
          x="88"
          y="54"
          width="244"
          height="168"
          rx="18"
          fill="url(#pqCard)"
          stroke="#849669"
          strokeWidth="2"
        />
        <rect x="88" y="54" width="244" height="32" rx="18" fill="#0F2E12" />
        <rect x="88" y="72" width="244" height="14" fill="#0F2E12" />
        <circle cx="108" cy="70" r="4" fill="#A9C78B" />
        <circle cx="122" cy="70" r="4" fill="#6E9A47" />
        <circle cx="136" cy="70" r="4" fill="#4b6043" />

        <rect x="108" y="102" width="112" height="10" rx="5" fill="#245A1F" />
        <rect x="108" y="120" width="154" height="7" rx="3.5" fill="#97A97C" />
        <rect x="108" y="134" width="132" height="7" rx="3.5" fill="#B5C99A" />

        <circle cx="292" cy="122" r="22" fill="#ddead1" stroke="#3F7A2E" strokeWidth="4" />
        <path
          d="M292 100 A22 22 0 1 1 273 133"
          fill="none"
          stroke="#245A1F"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <text
          x="292"
          y="126"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="#0F2E12"
        >
          Psi
        </text>

        <rect x="108" y="158" width="62" height="44" rx="9" fill="#245A1F" />
        <rect x="117" y="169" width="32" height="5" rx="2.5" fill="#A9C78B" />
        <rect x="117" y="180" width="44" height="5" rx="2.5" fill="#DCEBCA" />

        <rect x="178" y="158" width="62" height="44" rx="9" fill="#3F7A2E" />
        <rect x="187" y="169" width="36" height="5" rx="2.5" fill="#CFE1B9" />
        <rect x="187" y="180" width="42" height="5" rx="2.5" fill="#FFFFFF" />

        <rect x="248" y="158" width="64" height="44" rx="9" fill="#ddead1" stroke="#658354" strokeWidth="1.5" />
        <rect x="258" y="169" width="34" height="5" rx="2.5" fill="#245A1F" />
        <rect x="258" y="180" width="44" height="5" rx="2.5" fill="#606F49" />

        <path d="M58 244H364" stroke="#4b6043" strokeWidth="3" strokeLinecap="round" />
        <rect x="74" y="224" width="66" height="18" rx="4" fill="#245A1F" />
        <rect x="82" y="208" width="54" height="16" rx="4" fill="#6E9A47" />
        <circle cx="332" cy="222" r="20" fill="#0F2E12" />
        <path d="M325 222l5 5 10-10" stroke="#A9C78B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function MasteryGearsIllustration() {
  return (
    <div className="overflow-hidden rounded-3xl p-1" aria-hidden="true">
      <svg
        data-sr-zoom=""
        data-sr-zoom-min="0.92"
        data-sr-zoom-max="1.04"
        viewBox="0 0 220 150"
        className="h-auto w-full max-w-[210px] select-none"
      >
        <rect x="12" y="14" width="196" height="122" rx="24" fill="#DCEBCA" fillOpacity="0.65" />
        <circle cx="72" cy="54" r="20" fill="#b3cf99" stroke="#4b6043" strokeWidth="2" />
        <circle cx="72" cy="54" r="8" fill="#FAFDF8" />
        <circle cx="146" cy="48" r="15" fill="#A9C78B" stroke="#3F7A2E" strokeWidth="2" />
        <circle cx="146" cy="48" r="6" fill="#FAFDF8" />

        <rect
          x="48"
          y="68"
          width="74"
          height="50"
          rx="10"
          transform="rotate(-6 48 68)"
          fill="#0F2E12"
        />
        <rect
          x="94"
          y="64"
          width="78"
          height="52"
          rx="10"
          transform="rotate(5 94 64)"
          fill="#3F7A2E"
          stroke="#DCEBCA"
          strokeWidth="2"
        />
        <path
          d="M118 89l9 9 18-18"
          stroke="#DCEBCA"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
