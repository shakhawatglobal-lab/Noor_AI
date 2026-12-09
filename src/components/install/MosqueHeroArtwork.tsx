import React from 'react';

export function MosqueHeroArtwork() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Deep Royal Navy to Sunset-Turquoise Atmospheric Sky */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #04102B 0%, #071F52 36%, #0B3A7D 56%, #1D6FB0 72%, #7CC4EA 88%, #B2E4FA 100%)',
        }}
      />

      {/* Warm Celestial Horizon Halo Behind Mosque (Lower Half) */}
      <div
        className="absolute inset-x-0 top-[40%] h-[46%] opacity-85"
        style={{
          background:
            'radial-gradient(65% 58% at 56% 52%, rgba(254, 240, 138, 0.48) 0%, rgba(251, 191, 146, 0.34) 38%, rgba(56, 189, 248, 0.16) 70%, transparent 100%)',
        }}
      />

      {/* Cyan Neon Left Aura Around Brand Icon */}
      <div
        className="absolute -top-12 -left-12 h-72 w-72 rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(34, 211, 238, 0.65) 0%, rgba(16, 185, 129, 0.25) 45%, transparent 72%)',
        }}
      />

      {/* Full Scenic Mosque, Crescent, Clouds, Palms & Reflective Lake SVG */}
      <svg
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="installCloudLeft" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1D4E89" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#E6B8C8" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FDE6C4" stopOpacity="0.64" />
          </linearGradient>
          <linearGradient id="installMarbleWall" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8FBFF" />
            <stop offset="65%" stopColor="#DDEBF8" />
            <stop offset="100%" stopColor="#B8D4EC" />
          </linearGradient>
          <linearGradient id="installDomeCyan" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="48%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#0C4A6E" />
          </linearGradient>
          <linearGradient id="installArchGlow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id="installWaterSurface" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E6091" stopOpacity="0.92" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#A6E3FC" stopOpacity="0.96" />
          </linearGradient>
          <radialGradient id="installMoonHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.72" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#08245E" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Starry Sky Dots & Diamond Stars */}
        <g fill="#E0F7FA">
          <circle cx="140" cy="88" r="1.4" opacity="0.65" />
          <circle cx="295" cy="76" r="1.8" opacity="0.7" />
          <circle cx="430" cy="112" r="1.3" opacity="0.55" />
          <circle cx="565" cy="82" r="1.5" opacity="0.6" />
          <circle cx="715" cy="94" r="1.6" opacity="0.7" />
          <circle cx="820" cy="126" r="1.4" opacity="0.55" />
          <circle cx="910" cy="86" r="1.7" opacity="0.75" />
          <circle cx="1115" cy="136" r="1.5" opacity="0.7" />
          <circle cx="1065" cy="315" r="1.3" opacity="0.6" />
          <circle cx="190" cy="235" r="1.3" opacity="0.5" />
          {/* 4-point twinkling star accents */}
          <path d="M950 225 L953 234 L962 237 L953 240 L950 249 L947 240 L938 237 L947 234 Z" opacity="0.9" />
          <path d="M1110 175 L1112 181 L1118 183 L1112 185 L1110 191 L1108 185 L1102 183 L1108 181 Z" opacity="0.85" />
          <path d="M320 196 L322 201 L327 203 L322 205 L320 210 L318 205 L313 203 L318 201 Z" opacity="0.75" />
        </g>

        {/* Illuminated Golden Crescent Moon (Right Sky Below PWA Badge) */}
        <g transform="translate(1058, 305)">
          <circle cx="0" cy="0" r="64" fill="url(#installMoonHalo)" />
          <path
            d="M12 -34 C-11 -34 -28 -16 -28 6 C-28 28 -11 45 12 45 C23 45 33 41 40 34 C31 38 22 39 14 37 C-5 32 -16 14 -12 -6 C-9 -20 3 -30 17 -33 C15 -34 14 -34 12 -34 Z"
            fill="#FEF3C7"
          />
        </g>

        {/* Clouds, grand mosque, palms & shimmering lake positioned cleanly below hero copy */}
        <g transform="translate(0, 200)">
          {/* Soft Pastel Sunrise Clouds */}
          <g opacity="0.78">
            <ellipse cx="220" cy="285" rx="230" ry="52" fill="url(#installCloudLeft)" />
            <ellipse cx="380" cy="250" rx="190" ry="44" fill="url(#installCloudLeft)" />
            <ellipse cx="890" cy="268" rx="210" ry="42" fill="url(#installCloudLeft)" />
            <ellipse cx="640" cy="286" rx="260" ry="48" fill="#FDE6C4" opacity="0.34" />
          </g>

          {/* Distant Cyan Sanctuary Shoreline */}
          <path
            d="M0 412 Q240 388 480 404 T980 398 L1200 406 L1200 432 L0 432 Z"
            fill="#0F3557"
            opacity="0.65"
          />

          {/* Grand Illuminated White Marble Mosque */}
          <g transform="translate(275, 138)">
            {/* Left Secondary Dome & Wing */}
            <path d="M122 186 C122 146 176 146 176 186 Z" fill="url(#installDomeCyan)" />
            <line x1="149" y1="142" x2="149" y2="157" stroke="#FDE047" strokeWidth="2.5" />
            <rect x="88" y="186" width="136" height="94" rx="4" fill="url(#installMarbleWall)" />

            {/* Left Towering Ornate Minaret */}
            <rect x="174" y="88" width="24" height="192" fill="url(#installMarbleWall)" />
            <rect x="169" y="138" width="34" height="7" rx="3" fill="#CBD5E1" />
            <rect x="170" y="96" width="32" height="6" rx="3" fill="#CBD5E1" />
            <path d="M174 88 C174 68 198 68 198 88 Z" fill="url(#installDomeCyan)" />
            <line x1="186" y1="58" x2="186" y2="73" stroke="#FDE047" strokeWidth="2.5" />

            {/* Main Central Sanctuary Hall & Majestic Dome */}
            <path d="M298 158 C298 76 472 76 472 158 Z" fill="url(#installDomeCyan)" />
            <ellipse cx="385" cy="116" rx="32" ry="18" fill="#A5F3FC" opacity="0.28" />
            <line x1="385" y1="54" x2="385" y2="96" stroke="#FDE047" strokeWidth="3.2" />
            <circle cx="385" cy="54" r="4" fill="#FEF08A" />
            <rect x="292" y="158" width="186" height="16" fill="#E2E8F0" />

            {/* Central Grand Facade & Mihrab Arch Portal */}
            <rect x="218" y="174" width="334" height="106" fill="url(#installMarbleWall)" />
            <rect x="336" y="162" width="98" height="118" rx="4" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.5" />
            <path d="M352 280 V220 C352 192 385 180 385 180 C385 180 418 192 418 220 V280 Z" fill="url(#installArchGlow)" />
            <path d="M362 280 V226 C362 204 385 196 385 196 C385 196 408 204 408 226 V280 Z" fill="#FEF9C3" opacity="0.7" />

            {/* Illuminated Arcade Windows */}
            <g fill="url(#installArchGlow)" opacity="0.92">
              <path d="M242 280 V242 C242 228 256 222 256 222 C256 222 270 228 270 242 V280 Z" />
              <path d="M286 280 V242 C286 228 300 222 300 222 C300 222 314 228 314 242 V280 Z" />
              <path d="M456 280 V242 C456 228 470 222 470 222 C470 222 484 228 484 242 V280 Z" />
              <path d="M500 280 V242 C500 228 514 222 514 222 C514 222 528 228 528 242 V280 Z" />
              <path d="M108 280 V246 C108 234 120 229 120 229 C120 229 132 234 132 246 V280 Z" />
              <path d="M144 280 V246 C144 234 156 229 156 229 C156 229 168 234 168 246 V280 Z" />
            </g>

            {/* Right Towering Minaret & Wing */}
            <rect x="550" y="186" width="128" height="94" rx="4" fill="url(#installMarbleWall)" />
            <path d="M594 186 C594 148 648 148 648 186 Z" fill="url(#installDomeCyan)" />
            <rect x="552" y="64" width="28" height="216" fill="url(#installMarbleWall)" />
            <rect x="546" y="128" width="40" height="8" rx="3" fill="#CBD5E1" />
            <rect x="548" y="80" width="36" height="7" rx="3" fill="#CBD5E1" />
            <path d="M552 64 C552 40 580 40 580 64 Z" fill="url(#installDomeCyan)" />
            <line x1="566" y1="26" x2="566" y2="46" stroke="#FDE047" strokeWidth="2.8" />
            <g fill="url(#installArchGlow)" opacity="0.9">
              <path d="M594 280 V246 C594 235 606 230 606 230 C606 230 618 235 618 246 V280 Z" />
              <path d="M630 280 V246 C630 235 642 230 642 230 C642 230 654 235 654 246 V280 Z" />
            </g>

            {/* Cyan Neon Rim Highlight on Domes */}
            <path d="M304 156 C308 92 462 92 466 156" stroke="#67E8F9" strokeWidth="2" fill="none" opacity="0.7" />
          </g>

          {/* Reflective Shimmering Lake Surface & Mosque Reflection */}
          <rect x="0" y="418" width="1200" height="142" fill="url(#installWaterSurface)" />
          <g opacity="0.34">
            <ellipse cx="660" cy="442" rx="220" ry="14" fill="#FEF08A" />
            <ellipse cx="660" cy="462" rx="180" ry="10" fill="#67E8F9" />
            <rect x="440" y="424" width="420" height="3" fill="#BAE6FD" />
            <rect x="480" y="434" width="340" height="2" fill="#FEF08A" />
            <rect x="515" y="446" width="270" height="2" fill="#E0F2FE" />
            <rect x="560" y="458" width="180" height="2" fill="#67E8F9" />
          </g>

          {/* Lush Left Shore Palm Trees */}
          <g fill="#0A2829">
            <path d="M72 474 Q94 370 104 268 L113 270 Q106 372 88 476 Z" />
            <path d="M108 270 Q54 244 18 282 Q60 264 108 274 Z" />
            <path d="M108 268 Q68 214 34 226 Q72 234 108 268 Z" />
            <path d="M108 268 Q112 206 152 204 Q124 228 108 268 Z" />
            <path d="M108 270 Q162 236 196 274 Q148 258 108 274 Z" />
            <path d="M108 272 Q156 276 178 318 Q138 288 108 276 Z" />
            <path d="M210 434 Q216 378 220 330 L226 330 Q224 380 220 434 Z" />
            <path d="M223 330 Q186 314 168 338 Q196 328 223 334 Z" />
            <path d="M223 330 Q258 314 276 338 Q248 328 223 334 Z" />
            <path d="M223 330 Q226 296 252 296 Q236 312 223 330 Z" />
            <path d="M0 402 Q130 398 255 430 L0 442 Z" fill="#0B302C" />
          </g>

          {/* Right Shore Palms & Foliage */}
          <g fill="#0A2829">
            <path d="M1082 436 Q1074 372 1068 318 L1075 318 Q1082 374 1094 438 Z" />
            <path d="M1071 318 Q1034 300 1012 328 Q1042 316 1071 322 Z" />
            <path d="M1071 318 Q1106 298 1134 326 Q1100 314 1071 322 Z" />
            <path d="M1071 318 Q1072 280 1098 282 Q1082 298 1071 318 Z" />
            <path d="M960 434 Q1090 404 1200 404 L1200 442 L950 442 Z" fill="#0B302C" />
          </g>
        </g>
      </svg>

      {/* Bottom Water-to-Ice-Glass Transition Gradient */}
      <div
        className="absolute inset-x-0 bottom-0 h-20"
        style={{
          background:
            'linear-gradient(180deg, rgba(166, 227, 252, 0) 0%, rgba(166, 227, 252, 0.92) 72%, #A9E4FC 100%)',
        }}
      />
    </div>
  );
}

export function FooterMosqueSilhouette() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle Islamic 8-Point Star Geometric Lattice */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.14]" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="installFooterGeo" width="64" height="64" patternUnits="userSpaceOnUse">
            <path
              d="M32 6 L39 25 L58 32 L39 39 L32 58 L25 39 L6 32 L25 25 Z"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="0.9"
            />
            <circle cx="32" cy="32" r="22" fill="none" stroke="#22D3EE" strokeWidth="0.45" strokeDasharray="3 4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#installFooterGeo)" />
      </svg>

      {/* Footer Mosque Silhouette, Crescent, Stars & Palms */}
      <svg
        viewBox="0 0 1200 180"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-full w-full"
      >
        <defs>
          <linearGradient id="footerMosqueSil" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#04122B" stopOpacity="0.92" />
          </linearGradient>
        </defs>

        {/* Stars & Delicate Crescent */}
        <g fill="#BAE6FD" opacity="0.72">
          <circle cx="220" cy="42" r="1.5" />
          <circle cx="370" cy="28" r="1.3" />
          <circle cx="845" cy="34" r="1.6" />
          <circle cx="965" cy="46" r="1.4" />
          <path d="M518 24 C509 24 502 31 502 40 C502 49 509 56 518 56 C522 56 526 54 529 52 C522 53 515 48 514 40 C513 33 517 26 524 25 C522 24 520 24 518 24 Z" fill="#FDE68A" opacity="0.85" />
        </g>

        {/* Distant Hills & Foliage */}
        <path d="M0 132 Q220 96 460 128 T940 124 L1200 112 L1200 180 L0 180 Z" fill="#06284F" opacity="0.55" />

        {/* Centered Small Illuminated Mosque */}
        <g transform="translate(450, 34)">
          <rect x="64" y="64" width="172" height="44" rx="3" fill="url(#footerMosqueSil)" />
          {/* Minarets */}
          <rect x="52" y="26" width="11" height="82" fill="url(#footerMosqueSil)" />
          <path d="M52 26 C52 16 63 16 63 26 Z" fill="#67E8F9" opacity="0.75" />
          <rect x="237" y="26" width="11" height="82" fill="url(#footerMosqueSil)" />
          <path d="M237 26 C237 16 248 16 248 26 Z" fill="#67E8F9" opacity="0.75" />
          {/* Domes */}
          <path d="M112 64 C112 24 188 24 188 64 Z" fill="#22D3EE" fillOpacity="0.65" />
          <line x1="150" y1="14" x2="150" y2="30" stroke="#FDE047" strokeWidth="2" />
          <path d="M74 64 C74 44 104 44 104 64 Z" fill="#38BDF8" fillOpacity="0.5" />
          <path d="M196 64 C196 44 226 44 226 64 Z" fill="#38BDF8" fillOpacity="0.5" />
          {/* Warm Golden Arches */}
          <g fill="#FDE68A" opacity="0.9">
            <path d="M141 108 V84 C141 75 150 71 150 71 C150 71 159 75 159 84 V108 Z" />
            <path d="M114 108 V89 C114 82 121 79 121 79 C121 79 128 82 128 89 V108 Z" />
            <path d="M172 108 V89 C172 82 179 79 179 79 C179 79 186 82 186 89 V108 Z" />
          </g>
        </g>

        {/* Palm Trees Left & Right */}
        <g fill="#052142" opacity="0.88">
          <path d="M352 138 Q356 102 358 76 L363 76 Q362 104 360 138 Z" />
          <path d="M360 76 Q336 66 326 82 Q342 76 360 79 Z" />
          <path d="M360 76 Q384 66 394 82 Q378 76 360 79 Z" />
          <path d="M842 138 Q846 102 848 76 L853 76 Q852 104 850 138 Z" />
          <path d="M850 76 Q826 66 816 82 Q832 76 850 79 Z" />
          <path d="M850 76 Q874 66 884 82 Q868 76 850 79 Z" />
        </g>

        {/* Bottom Deep Navy Divider Gradient */}
        <rect x="0" y="128" width="1200" height="52" fill="#04102B" opacity="0.88" />
      </svg>
    </div>
  );
}
