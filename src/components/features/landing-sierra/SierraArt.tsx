/**
 * Ilustraciones de la landing de la Sierra del Rincón (SVG propio, sin imágenes externas): paisaje de la sierra con su pueblo,
 * productos de ejemplo y el aro de cifra. Todo decorativo (aria-hidden) salvo que se indique.
 */

import type { ReactNode } from 'react';

/** Paisaje de sierra por capas, con un pueblo, pinares y sol. Ocupa todo el ancho de su contenedor. */
export function SierraLandscape({ className }: { className?: string }) {
  const pine = 'M0,0 l-11,28 h7 l-9,24 h9 l-7,20 h22 l-7,-20 h9 l-9,-24 h7z';
  return (
    <svg viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0f3a2c" />
          <stop offset="0.55" stopColor="#215943" />
          <stop offset="1" stopColor="#d9b46a" />
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#f3c26b" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f3c26b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="far" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#5f9a82" />
          <stop offset="1" stopColor="#3f7a63" />
        </linearGradient>
        <linearGradient id="mid" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2f7058" />
          <stop offset="1" stopColor="#1f5a45" />
        </linearGradient>
        <linearGradient id="near" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#164634" />
          <stop offset="1" stopColor="#0d2f23" />
        </linearGradient>
        <path id="pine" d={pine} />
      </defs>

      <rect width="1440" height="640" fill="url(#sky)" />
      <circle cx="1130" cy="190" r="190" fill="url(#sun)" />
      <circle cx="1130" cy="190" r="46" fill="#ffeeb8" opacity="0.95" />

      {/* pájaros */}
      <g fill="none" stroke="#f6e7c1" strokeWidth="2.4" strokeLinecap="round" opacity="0.8">
        <path d="M820 120 q10 -12 20 0 q10 -12 20 0" />
        <path d="M880 150 q8 -9 16 0 q8 -9 16 0" />
        <path d="M770 160 q7 -8 14 0 q7 -8 14 0" />
      </g>

      <path d="M0,330 C120,260 220,310 340,240 C460,170 560,262 680,220 C800,178 900,270 1040,208 C1160,158 1280,240 1440,190 L1440,640 L0,640Z" fill="url(#far)" opacity="0.85" />

      <path d="M0,430 C140,360 260,420 400,370 C540,320 640,410 780,360 C920,310 1040,390 1180,350 C1290,320 1380,360 1440,340 L1440,640 L0,640Z" fill="url(#mid)" />

      {/* el pueblo, en la ladera media */}
      <g transform="translate(852 336)">
        <g fill="#f1e2c4"><rect x="0" y="12" width="26" height="20" /><rect x="34" y="6" width="22" height="26" /><rect x="64" y="14" width="30" height="18" /><rect x="102" y="9" width="20" height="23" /></g>
        <g fill="#b8532f"><path d="M-3,12 L13,-2 L29,12Z" /><path d="M31,6 L45,-8 L59,6Z" /><path d="M61,14 L79,0 L97,14Z" /><path d="M99,9 L112,-4 L125,9Z" /></g>
        <rect x="42" y="-26" width="6" height="22" fill="#f1e2c4" />
        <path d="M40,-26 L45,-36 L50,-26Z" fill="#b8532f" />
        <g fill="#3a2a1a" opacity="0.55"><rect x="9" y="20" width="5" height="7" /><rect x="42" y="16" width="5" height="7" /><rect x="76" y="22" width="5" height="7" /><rect x="109" y="19" width="4" height="6" /></g>
      </g>

      {/* pinares de media distancia */}
      <g fill="#1a4d3a" opacity="0.9">
        {[120, 170, 230, 330, 400, 560, 620, 690, 1000, 1060, 1230, 1300, 1370].map((x, i) => (
          <use key={x} href="#pine" transform={`translate(${x} ${392 + ((i * 13) % 30)}) scale(${0.8 + ((i * 7) % 5) / 14})`} />
        ))}
      </g>

      <path d="M0,520 C160,470 300,530 460,492 C620,452 760,522 920,492 C1080,462 1240,522 1440,484 L1440,640 L0,640Z" fill="url(#near)" />
      <g fill="#0d2f23">
        {[60, 140, 210, 470, 540, 760, 840, 1120, 1190, 1280, 1370].map((x, i) => (
          <use key={x} href="#pine" transform={`translate(${x} ${470 + ((i * 11) % 34)}) scale(${1.15 + ((i * 5) % 6) / 8})`} />
        ))}
      </g>
    </svg>
  );
}

/* ── Productos de ejemplo (ilustraciones) ─────────────────────────────────── */

export function HoneyJar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="honey" x1="0" x2="1">
          <stop offset="0" stopColor="#c98a1b" />
          <stop offset="0.5" stopColor="#f0b43a" />
          <stop offset="1" stopColor="#b9780f" />
        </linearGradient>
      </defs>
      <rect x="14" y="30" width="92" height="104" rx="22" fill="url(#honey)" />
      <rect x="22" y="12" width="76" height="24" rx="8" fill="#6b4a2b" />
      <rect x="22" y="12" width="76" height="8" rx="4" fill="#8a6339" />
      <rect x="28" y="62" width="64" height="48" rx="8" fill="#fbf3dc" />
      <path d="M60 74 l9 5 v10 l-9 5 -9 -5 v-10z" fill="#d99a1c" />
      <rect x="38" y="98" width="44" height="3" rx="1.5" fill="#b89b6a" />
      <rect x="22" y="40" width="10" height="70" rx="5" fill="#fff" opacity="0.22" />
    </svg>
  );
}

export function CheeseWheel({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 120" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="75" cy="94" rx="62" ry="14" fill="#000" opacity="0.12" />
      <path d="M12 56 v30 a63 18 0 0 0 126 0 v-30z" fill="#e8c36a" />
      <ellipse cx="75" cy="56" rx="63" ry="22" fill="#f4d886" />
      <path d="M75 56 L138 56 a63 22 0 0 0 -22 -17z" fill="#e4b95a" opacity="0.55" />
      <g fill="#d3a645"><ellipse cx="50" cy="52" rx="7" ry="3.5" /><ellipse cx="92" cy="60" rx="6" ry="3" /><ellipse cx="72" cy="46" rx="4" ry="2" /></g>
      <path d="M12 86 a63 18 0 0 0 126 0" fill="none" stroke="#c9953a" strokeWidth="2" opacity="0.5" />
    </svg>
  );
}

export function OilBottle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 170" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="oil" x1="0" x2="1">
          <stop offset="0" stopColor="#3f6b2c" />
          <stop offset="0.5" stopColor="#7fae45" />
          <stop offset="1" stopColor="#355a25" />
        </linearGradient>
      </defs>
      <rect x="32" y="4" width="16" height="16" rx="3" fill="#2b2b2b" />
      <path d="M32 20 h16 v26 c0 8 18 14 18 38 v66 a10 10 0 0 1 -10 10 h-32 a10 10 0 0 1 -10 -10 v-66 c0 -24 18 -30 18 -38z" fill="url(#oil)" />
      <rect x="18" y="92" width="44" height="48" rx="6" fill="#fbf3dc" />
      <circle cx="40" cy="108" r="8" fill="#6a9a3a" />
      <rect x="26" y="124" width="28" height="3" rx="1.5" fill="#b89b6a" />
      <rect x="22" y="62" width="7" height="86" rx="3.5" fill="#fff" opacity="0.22" />
    </svg>
  );
}


/**
 * Escena de producto de ejemplo: miel de montaña de Montejo de la Sierra, en una mesa de madera con un hayedo desenfocado al fondo
 * (el Hayedo de Montejo es el bosque más conocido del pueblo). Ilustración propia, no una foto.
 */
export function MontejoHoneyScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 300" className={className} role="img" aria-label="Ilustración de un tarro de miel de montaña de Montejo de la Sierra sobre una mesa de madera" focusable="false">
      <defs>
        <linearGradient id="mh-bg" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e9d9a6" />
          <stop offset="0.55" stopColor="#b9b072" />
          <stop offset="1" stopColor="#7f8a52" />
        </linearGradient>
        <linearGradient id="mh-honey" x1="0" x2="1">
          <stop offset="0" stopColor="#b8720c" />
          <stop offset="0.45" stopColor="#f2b53a" />
          <stop offset="1" stopColor="#a8650a" />
        </linearGradient>
        <linearGradient id="mh-wood" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#a8723f" />
          <stop offset="1" stopColor="#6f4724" />
        </linearGradient>
        <radialGradient id="mh-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff1c4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff1c4" stopOpacity="0" />
        </radialGradient>
        <filter id="mh-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <filter id="mh-blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
        <pattern id="mh-check" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#f6efe0" />
          <rect width="5" height="10" fill="#c0392b" opacity="0.8" />
          <rect width="10" height="5" fill="#c0392b" opacity="0.55" />
        </pattern>
      </defs>

      <rect width="360" height="300" fill="url(#mh-bg)" />
      <circle cx="285" cy="60" r="70" fill="url(#mh-glow)" />

      {/* hayedo desenfocado: troncos lisos y hojas doradas */}
      <g filter="url(#mh-blur)" opacity="0.85">
        <rect x="30" y="-10" width="26" height="230" fill="#6f6a4f" />
        <rect x="96" y="-10" width="16" height="220" fill="#7d7757" />
        <rect x="236" y="-10" width="22" height="220" fill="#6c6850" />
        <rect x="312" y="-10" width="30" height="230" fill="#756f54" />
      </g>
      <g filter="url(#mh-blur2)">
        <circle cx="60" cy="40" r="26" fill="#e0a233" opacity="0.8" />
        <circle cx="150" cy="22" r="22" fill="#c9852a" opacity="0.7" />
        <circle cx="210" cy="70" r="30" fill="#e9b84b" opacity="0.75" />
        <circle cx="320" cy="100" r="28" fill="#d99a2f" opacity="0.7" />
        <circle cx="120" cy="110" r="18" fill="#f1cf6b" opacity="0.7" />
        <circle cx="270" cy="30" r="16" fill="#b9771f" opacity="0.65" />
      </g>

      {/* mesa de madera */}
      <path d="M0,214 L360,214 L360,300 L0,300Z" fill="url(#mh-wood)" />
      <g stroke="#5a3a1c" strokeWidth="1.4" opacity="0.4" fill="none">
        <path d="M0,238 H360" /><path d="M0,262 H360" /><path d="M0,284 H360" />
        <path d="M70,214 V238 M210,238 V262 M120,262 V284 M290,214 V238" />
      </g>
      <path d="M0,214 H360" stroke="#c99765" strokeWidth="3" opacity="0.7" />

      {/* sombra y brillo de la miel sobre la mesa */}
      <ellipse cx="180" cy="236" rx="78" ry="12" fill="#2a1608" opacity="0.4" />
      <ellipse cx="236" cy="240" rx="40" ry="5" fill="#f2b53a" opacity="0.35" />

      {/* tarro */}
      <rect x="112" y="108" width="136" height="128" rx="26" fill="url(#mh-honey)" />
      <rect x="112" y="108" width="136" height="128" rx="26" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
      <rect x="124" y="124" width="16" height="96" rx="8" fill="#fff" opacity="0.28" />
      <rect x="226" y="128" width="8" height="84" rx="4" fill="#fff" opacity="0.14" />
      {/* tapa con paño de cuadros atado con cordel */}
      <path d="M104,104 C104,86 120,76 180,76 C240,76 256,86 256,104 L262,126 L98,126Z" fill="url(#mh-check)" />
      <path d="M98,126 q10,10 20,0 q10,10 20,0 q10,10 20,0 q10,10 20,0 q10,10 20,0 q10,10 20,0 q10,10 20,0 L262,126" fill="url(#mh-check)" stroke="#a02d22" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M104,112 q76,8 152,0" fill="none" stroke="#b08a52" strokeWidth="4" strokeLinecap="round" />
      <path d="M180,114 q-10,16 -16,26 M180,114 q10,16 16,26" fill="none" stroke="#b08a52" strokeWidth="3" strokeLinecap="round" />
      {/* etiqueta */}
      <rect x="132" y="150" width="96" height="66" rx="7" fill="#f8f0da" />
      <rect x="132" y="150" width="96" height="66" rx="7" fill="none" stroke="#b79a64" strokeWidth="1.2" />
      <path d="M180,158 l10,8 h-6 l8,9 h-9 l0,7 h-6 l0,-7 h-9 l8,-9 h-6z" fill="#3f7a4a" />
      <text x="180" y="190" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#2e4a2a" letterSpacing="0.6" fontFamily="inherit">MIEL DE MONTAÑA</text>
      <text x="180" y="202" textAnchor="middle" fontSize="7.2" fill="#6a5a3a" fontFamily="inherit">Montejo de la Sierra</text>
      <text x="180" y="211" textAnchor="middle" fontSize="6" fill="#8a7a58" fontFamily="inherit">500 g</text>
    </svg>
  );
}

/** Aro con cifra: gráfico de datos clave. `progress` de 0 a 1. */
export function StatRing({ progress, children, label }: { progress: number; children: ReactNode; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-24 w-24" role="img" aria-label={label}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-origen-pastel" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          className="text-origen-hoja"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center text-sm font-extrabold leading-tight text-origen-bosque">{children}</div>
    </div>
  );
}
