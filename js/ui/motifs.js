// Viloyat bannerlari ortidagi milliy naqshlar. To'rt oila: girih (koshin yulduzi), atlas (ikat to'lqini),
// so'zana (gul medalyon) va gilam (romb va qo'chqor shoxi). Har viloyatga o'z oilasi va o'z ko'rinishi (variant) beriladi,
// rangi viloyat rangidan olinadi — har biri boshqacha.

const FAMILY = {
  samarqand: ['girih', 0], buxoro: ['girih', 1], xorazm: ['girih', 2],
  fargona: ['atlas', 0], andijon: ['atlas', 1], namangan: ['suzani', 0],
  toshkent: ['suzani', 1], sirdaryo: ['suzani', 2], jizzax: ['gilam', 0],
  navoiy: ['gilam', 1], qashqadaryo: ['gilam', 2], surxondaryo: ['atlas', 2],
};

function tint(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `rgb(${c.join(',')})`;
}

const GOLD = '#ffd84a';
const TILES = {
  girih: (a, v) => {
    const rot = [0, 22.5, 0][v], inner = v === 2 ? `<circle cx="32" cy="32" r="5" fill="${GOLD}"/>` : `<path d="M32 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="${GOLD}"/>`;
    return `<g transform="rotate(${rot} 32 32)" fill="none" stroke="${a}" stroke-width="2.4"><rect x="16" y="16" width="32" height="32"/><rect x="16" y="16" width="32" height="32" transform="rotate(45 32 32)"/></g>${inner}<path d="M0 0l8 8M64 0l-8 8M0 64l8-8M64 64l-8-8" stroke="${GOLD}" stroke-width="2"/>`;
  },
  atlas: (a, v) => {
    const w = [10, 7, 12][v];
    return `<path d="M16 0c${w} 8 ${w} 16 0 21s-${w} 13 0 21 ${w} 14 0 22" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round"/><path d="M48 0c-${w} 8-${w} 16 0 21s${w} 13 0 21-${w} 14 0 22" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/><path d="M32 10l4 6-4 6-4-6z M32 42l4 6-4 6-4-6z" fill="${a}"/>`;
  },
  suzani: (a, v) => {
    const r = [6, 5, 7][v], petals = Array.from({ length: 8 }, (_, i) => { const t = i * Math.PI / 4; return `<circle cx="${(32 + Math.cos(t) * 13).toFixed(1)}" cy="${(32 + Math.sin(t) * 13).toFixed(1)}" r="${r}" fill="${a}"/>`; }).join('');
    return `${petals}<circle cx="32" cy="32" r="8" fill="${GOLD}"/><circle cx="32" cy="32" r="3.5" fill="${a}"/><circle cx="0" cy="0" r="5" fill="${GOLD}"/><circle cx="64" cy="0" r="5" fill="${GOLD}"/><circle cx="0" cy="64" r="5" fill="${GOLD}"/><circle cx="64" cy="64" r="5" fill="${GOLD}"/>`;
  },
  gilam: (a, v) => {
    const hook = v === 1 ? 'M24 32h-6m28 0h-6M32 24v-6m0 28v-6' : 'M22 26l-4-4 4-4M42 26l4-4-4-4M22 38l-4 4 4 4M42 38l4 4-4 4';
    return `<path d="M32 6l26 26-26 26L6 32z" fill="none" stroke="${GOLD}" stroke-width="2.6"/><path d="M32 18l14 14-14 14-14-14z" fill="${a}"/><path d="${hook}" fill="none" stroke="${a}" stroke-width="3" stroke-linecap="round"/><path d="M32 27l5 5-5 5-5-5z" fill="${GOLD}"/>`;
  },
};

/** CSS uchun: url("data:image/svg+xml,...") */
export function motif(key, color = '#1f63b8') {
  const [fam, v] = FAMILY[key] || ['girih', 0], body = TILES[fam](tint(color, 0.45), v);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
export const motifFamily = (key) => (FAMILY[key] || ['girih'])[0];
