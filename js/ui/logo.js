// Logotip: "TOSHKENT" yozuvi, "O" harfi ustida feruza gumbaz, tagida "RUNNER" lentasi.
export function logoSVG(id = 'a') {
  const T = (y, extra) => `<text x="200" y="${y}" text-anchor="middle" textLength="372" lengthAdjust="spacingAndGlyphs" font-size="80" ${extra}>TOSHKENT</text>`;
  return `<svg class="logo" viewBox="0 0 400 214" role="img" aria-label="Toshkent Runner" font-family="Kufam, sans-serif" font-weight="900">
  <defs>
    <linearGradient id="g1${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".52" stop-color="#ffffff"/><stop offset=".53" stop-color="#c9f1ee"/><stop offset="1" stop-color="#7fdcd6"/></linearGradient>
    <linearGradient id="g2${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d7d86"/><stop offset=".45" stop-color="#4fd0c4"/><stop offset="1" stop-color="#0d7d86"/></linearGradient>
  </defs>
  <g transform="rotate(-3 200 100)">
    <g stroke="#0b2a63" stroke-width="13" stroke-linejoin="round" fill="#0b2a63">
      <path d="M71 57c-1-20 9-29 21-41 12 12 22 21 21 41z"/>${T(118, '')}${T(124, '')}${T(130, '')}
    </g>
    <path d="M71 56c-1-20 9-28 21-40 12 12 22 20 21 40z" fill="url(#g2${id})"/>
    <g stroke="#0b6f74" stroke-width="2.400" fill="none"><path d="M82 56c-2-18 3-29 10-39M102 56c2-18-3-29-10-39M92 56V18"/></g>
    <path d="M67 53h50v8H67z" fill="#ffc52e"/><circle cx="92" cy="11" r="5" fill="#ffc52e"/>
    ${T(118, `fill="url(#g1${id})"`)}
    <g transform="translate(200 172)">
      <path d="M-136-29H136l15 15v27l-15 15H-136l-15-15v-27z" fill="#0b2a63" stroke="#0b2a63" stroke-width="12" stroke-linejoin="round" transform="translate(0 5)"/>
      <path d="M-136-29H136l15 15v27l-15 15H-136l-15-15v-27z" fill="#d4263a"/>
      <path d="M-131-23H131l13 12v21l-13 12H-131l-13-12v-21z" fill="none" stroke="#ffc52e" stroke-width="2.500"/>
      <text x="0" y="18" text-anchor="middle" textLength="216" lengthAdjust="spacingAndGlyphs" font-size="52" fill="#fff">RUNNER</text>
      <g fill="#ffc52e"><path d="M-127 0l8-8 8 8-8 8zM111 0l8-8 8 8-8 8z"/></g>
    </g>
  </g></svg>`;
}
