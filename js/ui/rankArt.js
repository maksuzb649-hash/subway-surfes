// Rank nishonlari: har bir rank uchun alohida belgi (64×64 SVG). Ranglar rank kartochkasidan (c — asosiy, c2 — ikkinchi).
// Ko'k-oq "asosiy" (F) va "ikkinchi" (S) bo'yoqlar har bir nishon nusxasida o'z gradientiga ega.
const F = 'url(#F)', S = 'url(#S)';
const star = (cx, cy, r, n = 5, k = 0.45) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * k : r; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; } return `${d}Z`; };
const ray = (cx, cy, r0, r1, n, w = 1.6) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return `<line x1="${(cx + Math.cos(a) * r0).toFixed(1)}" y1="${(cy + Math.sin(a) * r0).toFixed(1)}" x2="${(cx + Math.cos(a) * r1).toFixed(1)}" y2="${(cy + Math.sin(a) * r1).toFixed(1)}" stroke="${S}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('');

export const EMBLEMS = {
  diamond: `<path d="M20 14h24l10 12-22 26L10 26z" fill="${F}"/><path d="M20 14l6 12h12l6-12M10 26h44M26 26l6 26 6-26" fill="none" stroke="${S}" stroke-width="1.6" stroke-linejoin="round"/>`,
  mythic: `<path d="M22 50c-6-8-8-18-4-28 2 6 6 9 10 10-2-6 0-12 4-16 4 4 6 10 4 16 4-1 8-4 10-10 4 10 2 20-4 28z" fill="${F}"/><path d="M18 22c-4-6-10-8-12-6 4 0 6 4 8 8M46 22c4-6 10-8 12-6-4 0-6 4-8 8" fill="none" stroke="${S}" stroke-width="3" stroke-linecap="round"/><circle cx="27" cy="34" r="2.4" fill="${S}"/><circle cx="37" cy="34" r="2.4" fill="${S}"/>`,
  divine: `<ellipse cx="32" cy="14" rx="12" ry="4" fill="none" stroke="${S}" stroke-width="3"/><path d="M32 24c-8 0-14 6-26 2 6 10 14 14 22 14zM32 24c8 0 14 6 26 2-6 10-14 14-22 14z" fill="${F}"/><path d="M32 22l5 10-5 20-5-20z" fill="${S}"/>`,
  celestial: `<path d="M38 10a22 22 0 1 0 14 38A18 18 0 1 1 38 10z" fill="${F}"/><path d="${star(46, 20, 6)}${star(50, 38, 3.6)}${star(40, 30, 2.6)}" fill="${S}"/>`,
  immortal: `<path d="M32 56c-10-6-14-16-10-26 2 4 5 6 8 6-3-8 0-18 6-24 0 8 4 12 8 16 4-4 4-8 4-12 6 8 6 20 0 28-4 6-10 10-16 12z" fill="${F}"/><path d="M32 48c-4-3-5-8-3-12 2 3 4 4 6 4 2-3 2-6 2-8 3 4 3 10 0 13z" fill="${S}"/>`,
  eternal: `<path d="M18 8h28v4c0 10-10 14-10 20s10 10 10 20v4H18v-4c0-10 10-14 10-20S18 22 18 12z" fill="${F}"/><path d="M22 14h20c-2 6-8 10-10 14-2-4-8-8-10-14zM24 50c2-6 6-8 8-12 2 4 6 6 8 12z" fill="${S}"/><rect x="14" y="6" width="36" height="4" rx="2" fill="${S}"/><rect x="14" y="54" width="36" height="4" rx="2" fill="${S}"/>`,
  transcendent: `<path d="M32 50C22 44 20 30 32 14c12 16 10 30 0 36z" fill="${F}"/><path d="M32 50C20 50 10 42 8 30c10 2 18 8 24 20zM32 50c12 0 22-8 24-20-10 2-18 8-24 20z" fill="${S}"/><circle cx="32" cy="30" r="3.4" fill="#fff"/>`,
  supreme: `<path d="M10 46l-2-26 12 10 12-18 12 18 12-10-2 26z" fill="${F}"/><rect x="10" y="46" width="44" height="8" rx="2" fill="${S}"/><path d="M30 4h4v5h5v4h-5v5h-4v-5h-5V9h5z" fill="${S}"/><circle cx="20" cy="40" r="2.6" fill="#fff"/><circle cx="32" cy="38" r="3" fill="#fff"/><circle cx="44" cy="40" r="2.6" fill="#fff"/>`,
  infinity: `<path d="M32 32c-6-8-10-12-16-12a12 12 0 0 0 0 24c6 0 10-4 16-12 6-8 10-12 16-12a12 12 0 0 1 0 24c-6 0-10-4-16-12z" fill="none" stroke="${F}" stroke-width="7" stroke-linecap="round"/><path d="M32 32c-6-8-10-12-16-12a12 12 0 0 0 0 24c6 0 10-4 16-12 6-8 10-12 16-12a12 12 0 0 1 0 24c-6 0-10-4-16-12z" fill="none" stroke="${S}" stroke-width="1.8"/>`,
  omnipotent: `<circle cx="32" cy="36" r="18" fill="${F}"/><path d="M32 36m-14 0a14 6 0 1 0 28 0a14 6 0 1 0-28 0" fill="none" stroke="${S}" stroke-width="2"/><path d="M32 22c8 4 10 10 6 14-4-6-12-6-14 0-4-6 0-12 8-14z" fill="${S}"/><path d="M18 12l6 6 8-10 8 10 6-6-2 10H20z" fill="${S}"/>${ray(32, 36, 21, 27, 12, 1.4)}`,
  absolute: `<path d="M32 6l22 12v28L32 58 10 46V18z" fill="${F}"/><path d="M32 6l22 12-22 12-22-12zM32 30v28" fill="none" stroke="${S}" stroke-width="2" stroke-linejoin="round"/><path d="M32 30l22-12v28L32 58z" fill="#000" opacity=".28"/>`,
  omniversal: `<circle cx="32" cy="32" r="14" fill="${F}"/><ellipse cx="32" cy="32" rx="28" ry="9" fill="none" stroke="${S}" stroke-width="3" transform="rotate(-20 32 32)"/><circle cx="10" cy="18" r="4" fill="${S}"/><circle cx="54" cy="48" r="3" fill="${S}"/><path d="M22 28c4-4 10-6 18-2" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`,
  godlike: `<circle cx="32" cy="32" r="26" fill="none" stroke="${S}" stroke-width="3"/><path d="M36 6L18 36h12l-4 22 20-32H34z" fill="${F}"/>`,
  beyondInfinity: `<circle cx="32" cy="32" r="26" fill="none" stroke="${F}" stroke-width="5"/><circle cx="32" cy="32" r="18" fill="none" stroke="${S}" stroke-width="2.4"/><path d="M32 32m0-12a12 12 0 0 1 12 12M32 32m12 0a12 12 0 0 1-12 12M32 32m0 12a12 12 0 0 1-12-12M32 32m-12 0a12 12 0 0 1 12-12" fill="none" stroke="${F}" stroke-width="2.4"/><circle cx="32" cy="32" r="4" fill="${S}"/>`,
  unrivaled: `<path d="M22 54C8 46 6 26 14 12M42 54c14-8 16-28 8-42" fill="none" stroke="${S}" stroke-width="3" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${13 - i * 0.4}" cy="${46 - i * 8}" rx="3.4" ry="6" fill="${S}" transform="rotate(${-40 + i * 12} ${13 - i * 0.4} ${46 - i * 8})"/><ellipse cx="${51 + i * 0.4}" cy="${46 - i * 8}" rx="3.4" ry="6" fill="${S}" transform="rotate(${40 - i * 12} ${51 + i * 0.4} ${46 - i * 8})"/>`).join('')}<path d="${star(32, 30, 14)}" fill="${F}"/>`,
  primordial: `<path d="M32 6l22 12v28L32 58 10 46V18z" fill="${F}"/><path d="M26 20v24M26 26l10-6M26 34l10 6M38 18v28" fill="none" stroke="${S}" stroke-width="3" stroke-linecap="round"/>`,
  almighty: `<path d="M18 30c-8-2-12-10-10-18 4 6 8 8 12 8M46 30c8-2 12-10 10-18-4 6-8 8-12 8" fill="none" stroke="${S}" stroke-width="5" stroke-linecap="round"/><path d="M18 24c0-10 6-16 14-16s14 6 14 16v16c0 8-6 14-14 16-8-2-14-8-14-16z" fill="${F}"/><path d="M24 30h6v6h-6zM34 30h6v6h-6z" fill="${S}"/>`,
  supremeEternal: `<path d="M8 42h48l-6 8H14zM14 32h36l-5 8H19zM20 22h24l-4 8H24zM26 12h12l-3 8h-6z" fill="${F}"/><rect x="30" y="4" width="4" height="8" fill="${S}"/><circle cx="32" cy="4" r="3" fill="${S}"/><path d="M8 42l-4 4M56 42l4 4M14 32l-4 3M50 32l4 3" stroke="${S}" stroke-width="2.4" stroke-linecap="round"/>`,
  transcendence: `<path d="M32 30L6 18l8 18-6 8 24-8zM32 30l26-12-8 18 6 8-24-8z" fill="${F}"/><path d="M32 8l8 14-8 18-8-18z" fill="${S}"/>`,
  absoluteInfinity: `<path d="M32 6l28 48H4z" fill="${S}"/><path d="M32 30l14 24H18zM18 30l7 12h-14zM46 30l7 12H39zM32 6l7 12H25z" fill="${F}"/><path d="M25 18h14l-7 12zM11 42h14l-7 12zM39 42h14l-7 12z" fill="#000" opacity=".3"/>`,
  creator: `<circle cx="32" cy="32" r="10" fill="${F}"/>${ray(32, 32, 14, 26, 8, 3)}<circle cx="32" cy="32" r="20" fill="none" stroke="${F}" stroke-width="1.6" stroke-dasharray="3 4"/><circle cx="32" cy="32" r="4" fill="#fff"/>`,
  theOne: `<circle cx="32" cy="32" r="26" fill="${S}"/><circle cx="32" cy="32" r="22" fill="none" stroke="${F}" stroke-width="3"/><path d="M28 18l6-4v36h-6z" fill="${F}"/><circle cx="32" cy="52" r="2.4" fill="${F}"/>`,
  boundless: `<path d="M10 44c10-2 14-8 14-16s6-16 20-18c-6 6-6 12-2 16-8 0-12 6-10 12-6-2-10 2-10 6-4-2-8-2-12 0z" fill="${F}"/><path d="M8 26c8 0 14-2 18-6M6 34c10 0 16-2 22-6M14 52c10-4 18-4 30-2" fill="none" stroke="${S}" stroke-width="2.4" stroke-linecap="round"/>`,
  genesis: `<path d="M32 58c-11 0-16-8-16-18 0-12 8-22 16-22s16 10 16 22c0 10-5 18-16 18z" fill="${F}"/><path d="M32 20c0-8 4-12 10-14-1 7-4 11-10 14zM32 20c0-6-3-10-8-11 0 6 3 9 8 11z" fill="${S}"/><path d="M24 40c4-4 12-4 16 0" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>`,
  overlord: `<path d="M8 50l4-34 10 14 4-22 6 16 6-16 4 22 10-14 4 34z" fill="${S}"/><path d="M12 50l3-26 8 12 3-18 6 14 6-14 3 18 8-12 3 26z" fill="${F}"/><path d="M32 38l4 6-4 6-4-6z" fill="#ff2e4d"/><rect x="8" y="50" width="48" height="6" rx="2" fill="${S}"/>`,
};

let uid = 0;
/** Nishon SVG elementi: id — rank id, c/c2 — ranglar */
export function emblem(id, c, c2, cls = 'emb') {
  const n = ++uid, art = (EMBLEMS[id] || EMBLEMS.diamond).replaceAll('url(#F)', `url(#rF${n})`).replaceAll('url(#S)', `url(#rS${n})`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<defs><linearGradient id="rF${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', 0.35)}"/></linearGradient>`
    + `<linearGradient id="rS${n}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${mix(c2, '#ffffff', 0.3)}"/></linearGradient></defs>${art}`;
  return svg;
}
/** Ikki rang aralashmasi (#rrggbb) */
export function mix(a, b, k) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
