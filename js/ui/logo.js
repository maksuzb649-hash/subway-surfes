// Logotip: "TOSHKENT" (oq, hajmli), "O" ustida feruza gumbaz, ortida O'zbekiston bayrog'i lentasi va oltin "RUNNER".
// Hammasi vektor: har qanday ekranda tiniq.

/** Bayroq lentasi: yumshoq to'lqin bo'ylab ko'k, oq, yashil chiziqlar va ingichka qizil hoshiyalar */
function ribbon(id) {
  const x0 = 14, x1 = 386, N = 28, y = (x) => 120 + 9 * Math.sin((x - 60) / 330 * Math.PI * 1.6);
  const band = (a, b) => {
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N; top.push(`${x.toFixed(1)} ${(y(x) + a).toFixed(1)}`); bot.unshift(`${x.toFixed(1)} ${(y(x) + b).toFixed(1)}`); }
    return `M${top.join('L')}L${bot.join('L')}Z`;
  };
  const end = (x, dir) => { const yy = y(x); return `M${x} ${yy - 1}l${dir * 22} 4 ${-dir * 9} 19 ${dir * 9} 19 ${-dir * 22} 4z`; };
  return `
    <g filter="url(#sh${id})">
      <path d="${end(x0 + 4, -1)}" fill="#0a6f86"/><path d="${end(x1 - 4, 1)}" fill="#12802f"/>
      <path d="${band(0, 13)}" fill="#0099b5"/><path d="${band(13, 15.5)}" fill="#ce1126"/><path d="${band(15.5, 25.5)}" fill="#ffffff"/>
      <path d="${band(25.5, 28)}" fill="#ce1126"/><path d="${band(28, 41)}" fill="#1eb53a"/>
      <path d="${band(0, 6)}" fill="#fff" opacity=".22"/>
      <g fill="#fff"><circle cx="58" cy="${(y(58) + 6.5).toFixed(1)}" r="3.6"/><circle cx="59.6" cy="${(y(58) + 5.6).toFixed(1)}" r="3.1" fill="#0099b5"/>
      ${[0, 1, 2].map((i) => `<circle cx="${66 + i * 5}" cy="${(y(66 + i * 5) + 4).toFixed(1)}" r=".9"/><circle cx="${66 + i * 5}" cy="${(y(66 + i * 5) + 8.5).toFixed(1)}" r=".9"/>`).join('')}</g>
    </g>`;
}

export function logoSVG(id = 'a') {
  const T = (y, extra, len = 372, size = 82, txt = 'TOSHKENT') => `<text x="200" y="${y}" text-anchor="middle" textLength="${len}" lengthAdjust="spacingAndGlyphs" font-size="${size}" ${extra}>${txt}</text>`;
  const R = (y, extra) => T(y, extra, 262, 66, 'RUNNER');
  return `<svg class="logo" viewBox="0 0 400 236" role="img" aria-label="Toshkent Runner" font-family="Kufam, sans-serif" font-weight="900">
  <defs>
    <linearGradient id="w${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f2f9ff"/><stop offset=".56" stop-color="#cfe8ff"/><stop offset="1" stop-color="#8ec8ff"/></linearGradient>
    <linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".45" stop-color="#ffd23f"/><stop offset=".55" stop-color="#ffbe1a"/><stop offset="1" stop-color="#ff8f00"/></linearGradient>
    <linearGradient id="d${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b7f8f"/><stop offset=".45" stop-color="#53e0d4"/><stop offset="1" stop-color="#0b7f8f"/></linearGradient>
    <filter id="sh${id}" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#04123a" flood-opacity=".45"/></filter>
  </defs>
  <g transform="rotate(-3 200 110)">
    ${ribbon(id)}
    <!-- gumbaz -->
    <g stroke="#071a4a" stroke-width="12" stroke-linejoin="round" fill="#071a4a"><path d="M71 58c-1-20 9-29 21-41 12 12 22 21 21 41z"/></g>
    <path d="M71 57c-1-20 9-28 21-40 12 12 22 20 21 40z" fill="url(#d${id})"/>
    <g stroke="#0b6f74" stroke-width="2.2" fill="none"><path d="M82 57c-2-18 3-29 10-39M102 57c2-18-3-29-10-39M92 57V19"/></g>
    <path d="M78 24c4-5 8-8 14-9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5" fill="none"/>
    <path d="M67 54h50v8H67z" fill="#ffd23f"/><circle cx="92" cy="11" r="5" fill="#ffd23f"/>
    <!-- TOSHKENT: qalin chiziq, hajm (pastga siljigan qatlamlar) va yuz -->
    <g stroke="#071a4a" stroke-width="14" stroke-linejoin="round" fill="#071a4a">${T(116, '')}${T(124, '')}${T(130, '')}</g>
    <g fill="#1d5bd0">${T(122, '')}${T(126, '')}</g>
    ${T(116, `fill="url(#w${id})"`)}
    <!-- RUNNER: oltin -->
    <g stroke="#071a4a" stroke-width="13" stroke-linejoin="round" fill="#071a4a">${R(205, '')}${R(212, '')}${R(217, '')}</g>
    <g fill="#b55a00">${R(210, '')}${R(213, '')}</g>
    ${R(205, `fill="url(#g${id})"`)}
    <path d="M90 170h220" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
    <g fill="#fff"><path d="M338 150l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M60 182l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" opacity=".8"/></g>
  </g></svg>`;
}
