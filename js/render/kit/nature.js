import { CHUNK } from '../../config.js';
import * as THREE from 'three';
import { mixHex } from '../builder.js';
import { L } from '../textures.js';

// Daraxtlar, o'simliklar, toshlar, yer yuzasi va suv. Barglar shamolda tebranadi (aFx sway).

const TAU = Math.PI * 2;
export const warp = (r, k = 1) => { const p = r.range(0, 9), q = r.range(0, 9); return (x, y, z) => 1 + k * (0.14 * Math.sin(x * 5 + p) + 0.12 * Math.sin(y * 6 + q) + 0.1 * Math.sin(z * 5 + p + q)); };
/** Yo'lga yaqin daraxt shox-shabbasi yo'l ustiga osilmaydi: to'dalar narigi tomonga suriladi, chetlari (bo'rtiqlari bilan) |x| ≥ 4,3 m */
function canopy(x) { const a = Math.abs(x) < 12 ? Math.sign(x) || 1 : 0; return { a, fit: (cx, rr) => (a ? Math.max(0.6, Math.min(rr, (Math.abs(cx) - 4.3) / 1.3)) : rr), off: (dx) => (a ? a * Math.abs(dx) : dx) }; }
const leafy = (r, dark, light, o = {}) => ({ seg: o.seg ?? 9, rows: o.rows ?? 6, c: dark, top: light, warp: warp(r), layer: L.LEAVES, repU: o.repU ?? 2, repV: o.repV ?? 1.3, sway: o.sway ?? 1, swayType: 1 });

function trunk(b, x, z, pts, c, seg = 7) { b.lathe(x, 0, z, pts.map(([q, h], i) => [q, h, i ? c : mixHex(c, 0, 0.35)]), seg, { c, layer: L.WOOD, repU: 1, repV: 2 }); }
function branch(b, x, y, z, a, len, rise, r0, c) { b.tube([[x, y, z], [x + Math.cos(a) * len * 0.5, y + rise * 0.6, z + Math.sin(a) * len * 0.5], [x + Math.cos(a) * len, y + rise, z + Math.sin(a) * len]], [r0, r0 * 0.7, r0 * 0.4], 5, { c }); }

/** Chinor: keng soyali qari daraxt (Samarqand, Toshkent ko'chalari) */
export function chinor(b, x, z, r, o = {}) {
  const h = o.h ?? r.range(11, 15), sp = o.spread ?? h * 0.3, tc = 0xbdb196;
  trunk(b, x, z, [[0.62, 0], [0.46, 0.9], [0.38, h * 0.38], [0.3, h * 0.5]], tc, 8);
  for (let i = 0; i < 3; i++) branch(b, x, h * 0.42, z, i / 3 * TAU + r.range(0, 1), sp * 0.7, h * 0.22, 0.2, tc);
  const n = o.n ?? 7, [d, l] = o.leaf || [0x2f5a26, 0x8cbf4c], K = canopy(x);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r.range(-0.4, 0.4), q = i === n - 1 ? 0 : sp * r.range(0.55, 0.85), cx = x + K.off(Math.cos(a) * q), rr = K.fit(cx, sp * r.range(0.62, 0.82));
    b.ball(cx, h * (i === n - 1 ? 0.86 : r.range(0.6, 0.76)), z + Math.sin(a) * q, rr, rr * 0.78, rr, leafy(r, mixHex(d, 0x10240c, 0.2), mixHex(l, 0xffffff, r.range(0, 0.1))));
  }
}

/** Tut: past, yo'g'on tanali, dumaloq qalin shox-shabba (Buxoro, Farg'ona) */
export function tut(b, x, z, r, o = {}) {
  const h = o.h ?? r.range(6, 7.5), tc = 0x7a6248;
  trunk(b, x, z, [[0.55, 0], [0.48, 0.6], [0.5, 1.4], [0.42, 2.4], [0.3, 2.9]], tc, 8);
  for (let i = 0; i < 4; i++) branch(b, x, 2.6, z, i / 4 * TAU + r.range(0, 1), 1.3, 1.2, 0.2, tc);
  const [d, l] = o.leaf || [0x355e2a, 0x7fb04a], K = canopy(x), q0 = K.fit(x, 2.7);
  b.ball(x, h * 0.68, z, q0, q0 * 0.78, 2.7, leafy(r, d, l, { seg: 10, rows: 7 }));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + r.range(0, 1), cx = x + K.off(Math.cos(a) * 1.8), q = K.fit(cx, 1.7); b.ball(cx, h * 0.55, z + Math.sin(a) * 1.8, q, q * 0.8, 1.7, leafy(r, d, l)); }
}

/** Terak: baland va ingichka (yo'l bo'yi, dalalar chegarasi) */
export function terek(b, x, z, r, h = r.range(12, 17), o = {}) {
  b.cyl(x, 0, z, 0.24, 0.14, h * 0.3, 6, { c: 0xd8d2c2, cap: false, layer: L.WOOD, repV: 2 });
  const [d, l] = o.leaf || [0x2e6a2e, 0x9cc95a];
  b.ball(x, h * 0.42, z, 1.25, h * 0.2, 1.25, leafy(r, d, mixHex(d, l, 0.6), { seg: 8, rows: 7, repV: 3 }));
  b.ball(x, h * 0.66, z, 1.05, h * 0.26, 1.05, leafy(r, d, l, { seg: 8, rows: 8, repV: 3.5 }));
}

/** Archa: qatlam-qatlam to'q yashil konus (Zomin tog'lari) */
export function archa(b, x, z, r, h = r.range(5, 8), o = {}) {
  b.cyl(x, 0, z, 0.2, 0.14, 1.1, 5, { c: 0x5e4630, cap: false });
  const n = o.n ?? 4, [d, l] = o.leaf || [0x1d4a30, 0x4f9a5e];
  for (let i = 0; i < n; i++) {
    const y = 0.7 + i * h * 0.2, q = (1.5 - i * 0.28) * h / 6.2;
    b.lathe(x, y, z, [[q, 0, d], [q * 0.55, h * 0.18, mixHex(d, l, 0.5)], [0.03, h * 0.36, l]], 9, { c: d, layer: L.LEAVES, repU: 3, repV: 1.5, sway: 0.45, swayType: 1 });
  }
}

/** Saksovul: qumdagi qing'ir-qiyshiq buta (Qizilqum) */
export function saxaul(b, x, z, r, s = 1) {
  const tc = 0x8a7a5e;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + r.range(0, 0.8), l = r.range(0.9, 1.6) * s, y = r.range(1.2, 2.2) * s;
    b.tube([[x, 0, z], [x + Math.cos(a) * l * 0.4, y * 0.5, z + Math.sin(a) * l * 0.4], [x + Math.cos(a + 0.4) * l, y, z + Math.sin(a + 0.4) * l]], [0.12 * s, 0.07 * s, 0.03 * s], 4, { c: tc });
    b.ball(x + Math.cos(a + 0.4) * l, y + 0.1, z + Math.sin(a + 0.4) * l, 0.55 * s, 0.32 * s, 0.55 * s, leafy(r, 0x6f7a52, 0xaab88a, { seg: 6, rows: 4, sway: 0.5 }));
  }
}

/** Anor: qizil mevali kichik daraxt */
export function anor(b, x, z, r) {
  trunk(b, x, z, [[0.16, 0], [0.12, 1.2], [0.1, 1.6]], 0x6b5038, 5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + r.range(0, 1); b.ball(x + Math.cos(a) * 0.6, r.range(2.0, 2.6), z + Math.sin(a) * 0.6, 1.0, 0.85, 1.0, leafy(r, 0x2f5a2a, 0x6fa646, { seg: 7, rows: 5 })); }
  for (let i = 0; i < 9; i++) { const a = r.range(0, TAU), q = r.range(0.7, 1.3); b.ball(x + Math.cos(a) * q, r.range(1.7, 2.8), z + Math.sin(a) * q, 0.14, 0.13, 0.14, { seg: 6, rows: 4, c: 0x9e1b22, top: 0xe2453a, gloss: 0.5 }); }
}

/** Gullagan o'rik/olcha/olma: pushti yoki oq shox-shabba */
export function blossom(b, x, z, r, col = 0xf4b6c8) {
  trunk(b, x, z, [[0.22, 0], [0.17, 1.4], [0.13, 2.1]], 0x5a4030, 6);
  for (let i = 0; i < 3; i++) branch(b, x, 1.8, z, i / 3 * TAU + r.range(0, 1), 1.1, 1.0, 0.1, 0x5a4030);
  const K = canopy(x);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r.range(0, 1), q = i === 3 ? 0 : 1.1, cx = x + K.off(Math.cos(a) * q), rr = K.fit(cx, 1.25); b.ball(cx, r.range(2.8, 3.5), z + Math.sin(a) * q, rr, 1.0, 1.25, leafy(r, mixHex(col, 0x8a4a5a, 0.35), mixHex(col, 0xffffff, 0.45), { seg: 8, rows: 5 })); }
}

/** Yong'oq: keng dumaloq toj (Boysun, Qashqadaryo) */
export function yongoq(b, x, z, r) {
  trunk(b, x, z, [[0.5, 0], [0.38, 1], [0.32, 2.6], [0.26, 3.3]], 0x8f8578, 7);
  for (let i = 0; i < 3; i++) branch(b, x, 3, z, i / 3 * TAU + r.range(0, 1), 2.2, 1.6, 0.17, 0x8f8578);
  const K = canopy(x);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r.range(0, 0.8), q = i === 4 ? 0 : 2.3, cx = x + K.off(Math.cos(a) * q), rr = K.fit(cx, 2.2); b.ball(cx, r.range(5, 6.4), z + Math.sin(a) * q, rr, 1.7, 2.2, leafy(r, 0x2d4f24, 0x7aa84c)); }
}

/** Sarv: ingichka to'q yashil (bog'lar, maqbaralar yonida) */
export function cypress(b, x, z, r, h = r.range(6, 9)) {
  b.cyl(x, 0, z, 0.14, 0.1, 0.8, 5, { c: 0x5a4030, cap: false });
  b.ball(x, h * 0.52, z, 0.75, h * 0.46, 0.75, leafy(r, 0x1f4a2a, 0x4f8a4a, { seg: 8, rows: 8, repV: 3, sway: 0.5 }));
}

/** Majnuntol: shoxlari osilib turadi (ariq, hovuz bo'yi) */
export function willow(b, x, z, r, h = 6.5) {
  trunk(b, x, z, [[0.38, 0], [0.24, 1.2], [0.2, h * 0.62]], 0x6f573c, 6);
  b.ball(x, h * 0.82, z, h * 0.38, h * 0.22, h * 0.38, leafy(r, 0x4f8a35, 0xa9d05a));
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, q = h * 0.34, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, w = 0.5, dx = -Math.sin(a) * w, dz = Math.cos(a) * w, y0 = h * r.range(0.18, 0.34);
    b.sheet([X - dx, y0, Z - dz], [X + dx, y0, Z + dz], [X + dx, h * 0.84, Z + dz], [X - dx, h * 0.84, Z - dz], 1, 3, { c: 0x5c9a3b, top: 0x8fc04f, layer: L.LEAVES, uv: [0, 0, 0.5, 1.5] }, (u, v) => (1 - v) * 0.9);
  }
}

export function bush(b, x, y, z, q, r, c = 0x3f7d34, top = 0x86bf4c) { b.ball(x, y + q * 0.6, z, q, q * 0.75, q, leafy(r, c, top, { seg: 7, rows: 4, sway: 0.5 })); }

/** Atirgul butalari */
export function roses(b, x, z, w, d, r, cols = [0xd81b3c, 0xf06292, 0xffffff, 0xffb300]) {
  const n = Math.max(2, Math.round(w * d * 0.9));
  for (let i = 0; i < n; i++) {
    const X = x + r.range(-w / 2, w / 2), Z = z + r.range(-d / 2, d / 2), q = r.range(0.35, 0.55);
    bush(b, X, 0, Z, q, r, 0x2f6a2a, 0x6aa84a);
    const col = r.pick(cols);
    for (let k = 0; k < 4; k++) { const a = r.range(0, TAU); b.ball(X + Math.cos(a) * q * 0.7, q * r.range(0.8, 1.2), Z + Math.sin(a) * q * 0.7, 0.1, 0.09, 0.1, { seg: 5, rows: 3, c: col }); }
  }
}

/** Gulzor: hoshiyali to'shak, ustida zich gullar */
export function flowerBed(b, x, z, w, d, o = {}) {
  b.box(x, o.y ?? 0, z, w, 0.32, d, { c: o.curb ?? 0xd8cfc0, top: 0xffffff, topLayer: L.FLOWERS, tile: 2.2, skip: 'b' });
}

/** Mayda o'tlar (shamolda egiladi) */
export function grass(b, x0, x1, z0, z1, n, r, o = {}) {
  const c = o.c ?? 0x4f8a35, top = o.top ?? 0x9cc95a, h0 = o.h ?? 0.45;
  for (let i = 0; i < n; i++) {
    const x = r.range(x0, x1), z = r.range(z0, z1), y = o.y ?? 0, h = h0 * r.range(0.6, 1.3);
    for (let k = 0; k < 3; k++) {
      const a = r.range(0, TAU), dx = Math.cos(a) * 0.12, dz = Math.sin(a) * 0.12, lx = Math.cos(a + 1.5) * 0.12, lz = Math.sin(a + 1.5) * 0.12;
      b.quad([x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx * 0.2 + lx, y + h, z + dz * 0.2 + lz], [x - dx * 0.2 + lx, y + h, z - dz * 0.2 + lz], { c, top, two: true, sway: (px, py) => Math.min(1, (py - y) / h), swayType: 3 });
    }
  }
}

/** Qamishzor: daryo va ariq bo'yi */
export function reeds(b, x0, x1, z0, z1, n, r, y = 0) {
  for (let i = 0; i < n; i++) {
    const x = r.range(x0, x1), z = r.range(z0, z1), h = r.range(1.4, 2.4), a = r.range(0, TAU), dx = Math.cos(a) * 0.05, dz = Math.sin(a) * 0.05;
    b.quad([x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx * 0.3, y + h, z + dz * 0.3], [x - dx * 0.3, y + h, z - dz * 0.3], { c: 0x6f8a3a, top: 0xc9c47a, two: true, sway: (px, py) => (py - y) / h, swayType: 3 });
    if (r.chance(0.3)) b.cyl(x, y + h - 0.35, z, 0.05, 0.05, 0.3, 4, { c: 0x6b4a2a, sway: 1, swayType: 3 });
  }
}

/** Tosh uyumi */
export function rocks(b, x, z, s, r, c = 0xa49c90, n = 3) {
  for (let i = 0; i < n; i++) {
    const q = s * r.range(0.45, 1), a = r.range(0, TAU), d = s * r.range(0, 0.7);
    b.ball(x + Math.cos(a) * d, q * 0.35, z + Math.sin(a) * d, q, q * 0.7, q * r.range(0.7, 1.1), { seg: 7, rows: 5, c: mixHex(c, 0, 0.3), top: mixHex(c, 0xffffff, 0.1), warp: warp(r, 1.6), layer: L.ROCK, repU: 1.5, repV: 1 });
  }
}

/** Uzum tokzori: ustunlar, sim, barglar va osilgan shingillar */
export function vineRow(b, x, z0, z1, r, h = 2.2) {
  for (let z = z0; z > z1; z -= 3) b.box(x, 0, z, 0.1, h, 0.1, { c: 0x7a5a3a });
  b.box(x, h - 0.2, (z0 + z1) / 2, 0.04, 0.04, Math.abs(z1 - z0), { c: 0x555555, skip: 'b' });
  for (let z = z0 - 0.8; z > z1; z -= 1.6) {
    b.ball(x, h - 0.4, z, 0.55, 0.65, 0.85, leafy(r, 0x2f6a2a, 0x8cc152, { seg: 7, rows: 5 }));
    if (r.chance(0.5)) b.ball(x + r.range(-0.3, 0.3), h - 1.0, z, 0.12, 0.22, 0.12, { seg: 5, rows: 4, c: r.chance(0.5) ? 0x5a2a6a : 0x9ab040, gloss: 0.4 });
  }
}

/** Dala qatorlari: yon tomoni yashil, ustki qismi top rangida (paxta — oq, bug'doy — sariq) */
export function cropRows(b, x0, x1, o = {}) {
  const gap = o.gap ?? 0.95, h = o.h ?? 0.7, side = o.side ?? 0x3f7a2f, top = o.top ?? 0xf4f2ea, y = o.y ?? 0;
  for (let x = x0 + gap / 2; x < x1; x += gap) {
    b.extrude([[x + 0.34, y, side], [x + 0.26, y + h * 0.75, side], [x, y + h, top], [x - 0.26, y + h * 0.75, side], [x - 0.34, y, side]], -CHUNK, 0, { closed: false, seg: 8, layer: L.LEAVES, tile: 1.2, sway: o.sway ?? 0.25, swayType: 3 });
  }
}

/**
 * Yer yuzasi: x0..x1 oralig'ida, butun bo'lak uzunligida to'r. fn(x, z) → balandlik.
 * Bo'laklar orasida chok bo'lmasligi uchun fn z bo'yicha 40 metrli davriy bo'lishi kerak.
 * col(x, y, slope) → rang
 */
export function terrain(b, x0, x1, nx, fn, col, o = {}) {
  const nz = o.nz ?? 10, dz = CHUNK / nz, grid = [], e = 0.4, k = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = -j * dz, y = fn(x, z);
    const gx = (fn(x + e, z) - fn(x - e, z)) / (2 * e), gz = (fn(x, z + e) - fn(x, z - e)) / (2 * e), L2 = Math.hypot(gx, 1, gz);
    grid.push(b.vert(x, y, z, -gx / L2, 1 / L2, -gz / L2, k.setHex(col(x, y, Math.hypot(gx, gz))).toArray([]), x / (o.tile ?? 4), z / (o.tile ?? 4), { layer: o.layer ?? L.GRASS }));
  }
  b._flip = b.flipCheck();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, c = a + nx + 1;
    if (x1 > x0) { b.tri(grid[a], grid[a + 1], grid[c + 1]); b.tri(grid[a], grid[c + 1], grid[c]); } else { b.tri(grid[a], grid[c + 1], grid[a + 1]); b.tri(grid[a], grid[c], grid[c + 1]); }
  }
}

/** Suv yuzasi: oqadi va osmonni aks ettiradi */
export function water(b, x0, x1, y, o = {}) {
  const seg = 8, d = CHUNK / seg, c = o.c ?? 0x5fa7b8;
  for (let i = 0; i < seg; i++) b.quad([x0, y, -i * d], [x1, y, -i * d], [x1, y, -(i + 1) * d], [x0, y, -(i + 1) * d], { c, layer: L.WATER, uv: [x0 / 5, i * d / 5, x1 / 5, (i + 1) * d / 5], flow: true, gloss: 1 });
}
