import { L, sign } from './textures.js';
import { mixHex } from './builder.js';
import { LANE_X, CHUNK } from '../config.js';

// Ko'cha buyumlari va binolar. Hammasi "old tomoni +z ga qaragan" holda yasaladi,
// keyin yo'l chetiga burib qo'yiladi. O'lchamlar metrda.

export const PAL = {
  turk: 0x17a9a6, turkL: 0x4fd0c4, turkD: 0x0d7d86, cobalt: 0x1a4fa8, gold: 0xe5ad35, cream: 0xf6ecd6,
  adobe: [0xe8c591, 0xdcb37c, 0xf0d8ac, 0xe3bd8b, 0xf5e6c8], wood: 0x7d4a22, woodL: 0xa8703a, woodD: 0x4f2c13,
  steel: 0x9aa6b0, dark: 0x2d3640, white: 0xf5f6f4, red: 0xd13a34, leaf: [0x3f7d34, 0x86bf4c],
};
const TAU = Math.PI * 2;

/** Yo'l chetiga qo'yish: sgn -1 chap, 1 o'ng; dist — markazdan masofa; t — bo'lak ichidagi masofa */
export function side(b, sgn, dist, t, fn) { b.push(sgn * dist, 0, -t, sgn < 0 ? Math.PI / 2 : -Math.PI / 2); fn(b); b.pop(); }

// ---------- Yozuv va matolar ----------

export function board(b, text, x, y, z, w, h, o = {}) {
  const s = sign(text);
  b.box(x, y, z - 0.06, w + 0.16, h + 0.16, 0.1, { c: o.frame ?? 0x2b3138, skip: '' });
  b.quad([x - w / 2, y + 0.08, z], [x + w / 2, y + 0.08, z], [x + w / 2, y + 0.08 + h, z], [x - w / 2, y + 0.08 + h, z], { ...s });
  if (o.two) b.quad([x + w / 2, y + 0.08, z - 0.13], [x - w / 2, y + 0.08, z - 0.13], [x - w / 2, y + 0.08 + h, z - 0.13], [x + w / 2, y + 0.08 + h, z - 0.13], { ...s });
}

export function cloth(b, layer, x, y, z, w, h, o = {}) {
  b.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], { layer, ...o });
}

/** Yo'l-yo'l soyabon */
export function awning(b, x, y, z, w, dep, drop, c1, c2, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + i * w / n, e = a + w / n, c = i % 2 ? c1 : c2;
    b.quad([a, y - drop, z + dep], [e, y - drop, z + dep], [e, y, z], [a, y, z], { c, two: true });
    b.quad([a, y - drop - 0.28, z + dep], [e, y - drop - 0.28, z + dep], [e, y - drop, z + dep], [a, y - drop, z + dep], { c, two: true });
  }
}

// ---------- Daraxtlar ----------

const warp = (r) => { const p = r.range(0, 9), q = r.range(0, 9); return (x, y, z) => 1 + 0.13 * Math.sin(x * 5 + p) + 0.11 * Math.sin(y * 6 + q) + 0.1 * Math.sin(z * 5 + p + q); };

export function tree(b, x, z, r, o = {}) {
  const h = o.h ?? r.range(5.5, 8), [d, l] = o.leaf || PAL.leaf, sp = o.spread ?? h * 0.3;
  const tr = o.trunk ?? 0x8a6a4a, ty = h * 0.46;
  b.lathe(x, 0, z, [[0.34, 0, mixHex(tr, 0, 0.45)], [0.2, 0.7, tr], [0.16, ty], [0.1, ty + 1.1]], 6, { c: tr });
  for (let i = 0; i < 2; i++) { const a = r.range(0, TAU); b.tube([[x, ty * 0.75, z], [x + Math.cos(a) * sp * 0.6, ty + 0.9, z + Math.sin(a) * sp * 0.6]], 0.07, 4, { c: tr }); }
  const n = o.n ?? 5;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r.range(-0.4, 0.4), q = i === n - 1 ? 0 : sp * r.range(0.5, 0.75), rr = sp * r.range(0.62, 0.86);
    const y = h * (i === n - 1 ? 0.88 : r.range(0.6, 0.76)), k = r.range(-0.06, 0.12);
    b.ball(x + Math.cos(a) * q, y, z + Math.sin(a) * q, rr, rr * 0.82, rr, { seg: 8, rows: 5, c: mixHex(d, 0x10240c, 0.25), top: mixHex(l, 0xffffff, Math.max(0, k)), warp: warp(r) });
  }
}

/** Mirzaterak — O'zbekiston yo'llaridagi baland, ingichka daraxt */
export function poplar(b, x, z, r, h = r.range(9, 13)) {
  b.cyl(x, 0, z, 0.2, 0.12, h * 0.25, 5, { c: 0xcfc6b2, cap: false });
  b.ball(x, h * 0.56, z, 0.95, h * 0.44, 0.95, { seg: 7, rows: 7, c: 0x2f6a2f, top: 0x8cc152, warp: warp(r) });
}

export function willow(b, x, z, r, h = 6) {
  b.lathe(x, 0, z, [[0.36, 0], [0.2, 1], [0.16, h * 0.6]], 6, { c: 0x6f573c });
  b.ball(x, h * 0.8, z, h * 0.4, h * 0.24, h * 0.4, { seg: 8, rows: 5, c: 0x4f8a35, top: 0xa9d05a, warp: warp(r) });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, q = h * 0.36, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, w = 0.55, dx = -Math.sin(a) * w, dz = Math.cos(a) * w, y = h * r.range(0.2, 0.36);
    b.quad([X - dx, y, Z - dz], [X + dx, y, Z + dz], [X + dx, h * 0.82, Z + dz], [X - dx, h * 0.82, Z - dz], { c: 0x5c9a3b, top: 0x8fc04f, two: true });
  }
}

export function archa(b, x, z, r, h = r.range(4, 6.5)) {
  b.cyl(x, 0, z, 0.16, 0.12, 0.8, 5, { c: 0x6b4c33, cap: false });
  for (let i = 0; i < 3; i++) { const y = 0.6 + i * h * 0.27, q = (1.35 - i * 0.34) * h / 5; b.lathe(x, y, z, [[q, 0, 0x1f5a3a], [q * 0.5, h * 0.2, 0x2f7a49], [0.03, h * 0.42, 0x58a765]], 8, {}); }
}

export function bush(b, x, y, z, q, r, c = 0x3f7d34, top = 0x86bf4c) { b.ball(x, y + q * 0.6, z, q, q * 0.75, q, { seg: 7, rows: 4, c, top, warp: warp(r) }); }

export function tulips(b, x, z, w, d, r, cols = [0xe23b3b, 0xf6c02c, 0xe85d9a, 0xffffff], y = 0) {
  b.box(x, y, z, w, 0.22, d, { c: 0xd8c9ae, top: 0x4f8f3a });
  const n = Math.round(w * d * 2.4);
  for (let i = 0; i < n; i++) {
    const X = x + r.range(-w / 2 + 0.15, w / 2 - 0.15), Z = z + r.range(-d / 2 + 0.15, d / 2 - 0.15), h = r.range(0.24, 0.42);
    b.lathe(X, y + 0.2, Z, [[0.02, 0, 0x4f8f3a], [0.02, h - 0.1, 0x4f8f3a], [0.1, h, r.pick(cols)], [0.07, h + 0.15]], 4, { c: r.pick(cols) });
  }
}

// ---------- Odamlar, chiroqlar, mayda buyumlar ----------

export function person(b, x, y, z, ry, r) {
  const skin = r.pick([0xe8b48c, 0xd99f74, 0xc98a60]), top = r.pick([0x2b6cb0, 0xc0392b, 0x2f855a, 0xd69e2e, 0x805ad5, 0xf5f5f5, 0x319795]), leg = r.pick([0x2d3748, 0x4a5568, 0x744210]);
  const s = r.range(0.92, 1.06), robe = r.chance(0.35);
  b.push(x, y, z, ry, s);
  if (robe) b.loft([{ x: 0, y: 0.1, rx: 0.27, rz: 0.2 }, { x: 0, y: 0.95, rx: 0.2, rz: 0.15 }, { x: 0, y: 1.38, rx: 0.22, rz: 0.14 }, { x: 0, y: 1.46, rx: 0.08, rz: 0.08 }], 7, { c: top });
  else {
    for (const q of [-0.1, 0.1]) b.cyl(q, 0, 0, 0.07, 0.09, 0.85, 5, { c: leg, cap: false });
    b.loft([{ x: 0, y: 0.8, rx: 0.18, rz: 0.12 }, { x: 0, y: 1.1, rx: 0.19, rz: 0.13 }, { x: 0, y: 1.4, rx: 0.22, rz: 0.13 }, { x: 0, y: 1.47, rx: 0.08, rz: 0.08 }], 7, { c: top });
  }
  for (const q of [-1, 1]) b.tube([[q * 0.22, 1.38, 0], [q * 0.29, 1.08, 0.04], [q * 0.25, 0.82, 0.1]], 0.055, 4, { c: top });
  b.ball(0, 1.62, 0, 0.13, 0.155, 0.135, { seg: 7, rows: 5, c: skin });
  if (r.chance(0.55)) { b.cyl(0, 1.67, 0, 0.135, 0.12, 0.09, 8, { c: 0x1c1c22, top: 0x1c1c22 }); } else b.ball(0, 1.67, -0.02, 0.142, 0.125, 0.145, { seg: 7, rows: 4, c: r.pick([0x1f1510, 0x3a2417]) });
  b.pop();
}

export function lampOld(b, x, z, y = 0) {
  b.lathe(x, y, z, [[0.2, 0], [0.13, 0.35], [0.07, 0.5], [0.055, 3.4]], 6, { c: 0x25453f });
  for (const s of [-1, 1]) {
    b.tube([[x, y + 3.1, z], [x + s * 0.32, y + 3.45, z], [x + s * 0.5, y + 3.3, z]], 0.03, 4, { c: 0x25453f });
    b.lathe(x + s * 0.5, y + 2.85, z, [[0.07, 0], [0.16, 0.12], [0.16, 0.34], [0.03, 0.48]], 6, { c: 0xffdf9c, glow: 1 });
  }
  b.ball(x, y + 3.5, z, 0.09, 0.12, 0.09, { seg: 6, c: PAL.gold });
}

export function lampNew(b, x, z, dir, flag) {
  b.cyl(x, 0, z, 0.11, 0.07, 6.4, 6, { c: 0xdfe5e8, cap: false });
  b.tube([[x, 6.2, z], [x + dir * 0.6, 6.75, z], [x + dir * 1.7, 6.85, z]], 0.05, 4, { c: 0xdfe5e8 });
  b.box(x + dir * 1.75, 6.72, z, 0.75, 0.1, 0.26, { c: 0xffffff, skip: '', glow: 0.9, layerAll: true });
  if (flag) {
    b.box(x + dir * 0.42, 3.4, z, 0.7, 1.9, 0.04, { c: 0xffffff, skip: '' });
    for (const [y, h, c] of [[4.72, 0.58, 0x1f9fd6], [3.4, 0.58, 0x23a455]]) b.box(x + dir * 0.42, y, z, 0.71, h, 0.05, { c, skip: '' });
    for (const y of [4.66, 4.0]) b.box(x + dir * 0.42, y, z, 0.71, 0.06, 0.055, { c: 0xd2323a, skip: '' });
  }
}

export function bench(b, x, y, z, ry, w = 1.9) {
  b.push(x, y, z, ry);
  for (let i = 0; i < 3; i++) b.box(0, 0.44, -0.18 + i * 0.17, w, 0.05, 0.13, { c: PAL.woodL });
  for (let i = 0; i < 2; i++) b.box(0, 0.68 + i * 0.2, -0.32, w, 0.13, 0.04, { c: PAL.woodL, skip: '' });
  for (const s of [-1, 1]) { b.box(s * w * 0.38, 0, 0, 0.07, 0.44, 0.44, { c: PAL.dark }); b.box(s * w * 0.38, 0.4, -0.34, 0.07, 0.55, 0.06, { c: PAL.dark }); }
  b.pop();
}

export function jar(b, x, y, z, s = 1, c = 0xb9683a) { b.lathe(x, y, z, [[0.12 * s, 0], [0.27 * s, 0.22 * s], [0.29 * s, 0.4 * s], [0.13 * s, 0.68 * s], [0.17 * s, 0.76 * s]], 8, { c }); b.disc(x, y + 0.72 * s, z, 0.13 * s, 8, { c: 0x4a2412 }); }

export function melon(b, x, y, z, q, kind = 0, far = false) {
  if (kind === 1) b.ball(x, y + q * 0.92, z, q, q * 0.92, q, { seg: far ? 6 : 8, rows: 4, c: 0x2c7a35, top: 0x48a04b, stripe: [far ? 6 : 8, 0x17491f] });
  else b.ball(x, y + q * 0.8, z, q * 1.25, q * 0.8, q * 0.85, { seg: far ? 6 : 8, rows: 4, c: 0xd99a2b, top: 0xf7d35a });
}

/** Yo'l ustidagi bayroqchalar (baland, uchishga xalaqit bermaydi) */
export function pennants(b, t, y, half, r) {
  const n = 18, cols = [0x1f9fd6, 0xffffff, 0x23a455, 0xf2b632, 0xd8433f], pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; pts.push([u * half, y - (1 - u * u) * 1.1, -t]); }
  b.tube(pts, 0.025, 3, { c: 0x3a3a3a });
  for (let i = 0; i < n; i++) {
    const a = pts[i], e = pts[i + 1], m = [(a[0] + e[0]) / 2, Math.min(a[1], e[1]) - 0.75, -t], c = cols[(i + r.int(0, 1)) % 5];
    b.quad([a[0] + 0.05, a[1], -t], [m[0], m[1], m[2]], [e[0] - 0.05, e[1], -t], [e[0] - 0.05, e[1], -t], { c, two: true });
  }
}

export function lanterns(b, t, y, half) {
  const n = 9, pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; pts.push([u * half, y - (1 - u * u) * 0.9, -t]); }
  b.tube(pts, 0.025, 3, { c: 0x3a3a3a });
  for (let i = 1; i < n; i++) b.lathe(pts[i][0], pts[i][1] - 0.72, -t, [[0.1, 0], [0.26, 0.14], [0.26, 0.46], [0.08, 0.66]], 7, { c: [0xffb347, 0xff7e5f, 0x7fdbda, 0xffe08a][i % 4], glow: 1 });
}

export function car(b, x, z, ry, c) {
  b.push(x, 0, z, ry);
  const body = [[-0.78, 0.28], [0.78, 0.28], [0.8, 0.62], [0.72, 0.82], [-0.72, 0.82], [-0.8, 0.62]];
  b.extrude(body, -1.95, 1.95, { c });
  b.extrude([[-0.68, 0.8], [0.68, 0.8], [0.54, 1.34], [-0.54, 1.34]], -1.25, 0.85, { c: 0x25323d, capC: 0x25323d });
  b.box(0, 1.33, -0.2, 1.08, 0.05, 1.7, { c });
  for (const s of [-1, 1]) {
    for (const q of [-1.2, 1.2]) { b.push(s * 0.74, 0.3, q, 0, 1, 0, -s * Math.PI / 2); b.cyl(0, 0, 0, 0.3, 0.3, 0.14, 9, { c: 0x1c1f22, top: 0xb8c0c6 }); b.pop(); }
    b.box(s * 0.56, 0.52, 1.95, 0.3, 0.14, 0.06, { c: 0xfff6d8, glow: 0.8, skip: '' });
    b.box(s * 0.56, 0.52, -1.95, 0.3, 0.12, 0.06, { c: 0xd3222a, glow: 0.7, skip: '' });
  }
  b.box(0, 0.3, 0, 1.64, 0.14, 4.0, { c: 0x2a2f34, skip: '' });
  b.pop();
}

export function fountain(b, x, z, s = 1) {
  b.push(x, 0, z, 0, s);
  b.lathe(0, 0, 0, [[2.6, 0], [2.6, 0.5], [2.35, 0.55], [2.35, 0.32]], 16, { c: 0xe9e2d2, hard: true });
  b.disc(0, 0.36, 0, 2.4, 16, { c: 0x4fc3d9, layer: L.WATER, flow: true });
  b.lathe(0, 0, 0, [[0.5, 0], [0.24, 0.5], [0.2, 1.1], [1.05, 1.3], [1.1, 1.42]], 12, { c: 0xe9e2d2 });
  b.disc(0, 1.38, 0, 1.0, 12, { c: 0x4fc3d9 });
  b.lathe(0, 1.4, 0, [[0.05, 0], [0.12, 0.9], [0.5, 1.25], [0.8, 0.85], [0.95, 0]], 10, { c: 0xdff6fb, glow: 0.25 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p = []; for (let k = 0; k <= 4; k++) { const u = k / 4, q = 2.1 - u * 1.3; p.push([Math.cos(a) * q, 0.4 + 1.5 * 4 * u * (1 - u) * 0.8, Math.sin(a) * q]); } b.tube(p, 0.05, 3, { c: 0xe8fbff, glow: 0.2 }); }
  b.pop();
}

// ---------- Eski shahar ----------

export function dome(b, x, y, z, q, o = {}) {
  const dh = o.drum ?? q * 0.55;
  b.lathe(x, y, z, [[q * 1.04, 0], [q * 1.04, dh]], 20, { layer: L.BAND, repU: Math.max(3, Math.round(q * 1.4)), c: 0xffffff });
  b.lathe(x, y + dh, z, [[q * 1.12, 0], [q * 1.12, 0.16], [q * 1.0, 0.24]], 20, { c: PAL.cream, hard: true });
  const pts = []; for (let i = 0; i <= 9; i++) { const a = i / 9; pts.push([Math.max(0.02, q * Math.cos(a * Math.PI / 2) ** 0.8 * (1 + 0.1 * Math.sin(a * Math.PI))), q * 1.22 * Math.sin(a * Math.PI / 2) ** 0.95]); }
  const c = o.c ?? PAL.turk;
  b.lathe(x, y + dh + 0.22, z, pts.map((p, i) => [p[0], p[1], mixHex(mixHex(c, 0x06343c, 0.3), mixHex(c, 0xffffff, 0.2), i / 9)]), 24, { ribs: o.ribs ?? 24, ribAmp: 0.035 });
  const ty = y + dh + 0.2 + q * 1.22;
  b.lathe(x, ty - 0.05, z, [[0.14, 0], [0.06, 0.2], [0.17, 0.42], [0.05, 0.62], [0.11, 0.8], [0.02, 1.3]], 6, { c: PAL.gold });
}

export function minaret(b, x, z, h, q = 1.25) {
  const c = 0xe2bd86;
  const rows = [[q * 1.15, 0], [q * 1.05, h * 0.06]]; b.lathe(x, 0, z, rows, 12, { c, layer: L.BRICK, repU: 3, repV: 3 });
  const seg = [[0.06, 0.3, 0], [0.3, 0.36, 1], [0.36, 0.58, 0], [0.58, 0.65, 2], [0.65, 0.84, 0]];
  for (const [a, e, k] of seg) {
    const ra = q * (1.05 - a * 0.42), re = q * (1.05 - e * 0.42);
    if (k) b.lathe(x, a * h, z, [[ra * 1.03, 0], [re * 1.03, (e - a) * h]], 12, { layer: k === 1 ? L.BAND : L.STAR, repU: k === 1 ? 3 : 4, repV: k === 1 ? 0 : 1.6 });
    else b.lathe(x, a * h, z, [[ra, 0], [re, (e - a) * h]], 12, { c, layer: L.BRICK, repU: 3, repV: 3 });
  }
  const rt = q * 0.7, y = h * 0.84;
  b.lathe(x, y, z, [[rt, 0], [rt * 1.6, 0.6], [rt * 1.6, 0.85]], 12, { c: PAL.cream });
  b.disc(x, y + 0.85, z, rt * 1.6, 12, { c: PAL.cream });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.cyl(x + Math.sin(a) * rt * 1.25, y + 0.85, z + Math.cos(a) * rt * 1.25, 0.1, 0.1, h * 0.085, 4, { c, cap: false }); }
  b.cyl(x, y + 0.85, z, rt * 0.8, rt * 0.8, h * 0.085, 8, { c: 0x5a3b22, cap: false });
  dome(b, x, y + 0.85 + h * 0.085, z, rt * 1.45, { drum: 0.25, ribs: 14 });
}

/** Peshtoq: koshinli ulkan portal */
export function portal(b, w = 11, h = 14, o = {}) {
  const d = 2.6;
  b.arch(0, 0, -d / 2, w, h, w * 0.56, h * 0.74, d, { c: 0xffffff, layer: L.STAR, tile: 3.2, inner: PAL.cream, back: 0xf3e2bd, backLayer: L.BRICK, backTile: 3, depth: d * 0.9, noBack: true, topC: PAL.cream });
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.45), 0, 0.02, 0.9, h, 0.12, { layer: L.BAND, fit: [0.18, 1], c: 0xffffff });
  b.box(0, h - 1.5, 0.03, w - 1.8, 1.4, 0.12, { layer: L.BAND, fit: [3, 1], c: 0xffffff });
  b.box(0, h, -d / 2, w + 0.5, 0.45, d + 0.4, { c: PAL.cream, skip: '' });
  b.arch(0, 0, -d + 0.45, w * 0.36, h * 0.42, w * 0.2, h * 0.3, 0.3, { c: 0xffffff, layer: L.BAND, tile: 2.2, inner: PAL.woodD, back: 0xffffff, backLayer: L.DOOR, backTile: w * 0.2, depth: 0.2, noBack: true });
  if (o.towers !== false) for (const s of [-1, 1]) {
    const X = s * (w / 2 + 0.7);
    b.lathe(X, 0, -0.9, [[0.95, 0], [0.8, h * 0.4]], 10, { layer: L.BRICK, c: 0xe2bd86, repU: 2, repV: 3 });
    b.lathe(X, h * 0.4, -0.9, [[0.82, 0], [0.8, h * 0.2]], 10, { layer: L.STAR, repU: 2, repV: 2.4 });
    b.lathe(X, h * 0.6, -0.9, [[0.8, 0], [0.7, h * 0.44]], 10, { layer: L.BRICK, c: 0xe2bd86, repU: 2, repV: 3 });
    dome(b, X, h * 1.04, -0.9, 0.92, { drum: 0.45, ribs: 14 });
  }
}

export function house(b, r, w, h, dep = 7, o = {}) {
  const c = o.c ?? r.pick(PAL.adobe), brick = r.chance(0.5);
  b.box(0, 0, -dep / 2, w, h, dep, { c, layer: brick ? L.BRICK : L.PLASTER, tile: brick ? 2.6 : 5, ao: 0.38, skip: 'bk' });
  b.box(0, h, -dep / 2, w + 0.24, 0.34, dep + 0.24, { c: mixHex(c, 0xffffff, 0.35), skip: 'k' });
  const n = Math.floor(w / 0.95);
  for (let i = 0; i < n; i++) b.box(-w / 2 + (i + 0.5) * w / n, h - 0.62, 0.18, 0.16, 0.18, 0.5, { c: PAL.woodD, skip: 'k' });
  // Eshik
  const dx = r.range(-w * 0.3, w * 0.3);
  b.arch(dx, 0, 0.09, 2.1, 3.0, 1.25, 2.4, 0.2, { c: r.pick([PAL.turk, PAL.cobalt, PAL.cream]), back: 0xffffff, backLayer: L.DOOR, backTile: 2.4, inner: PAL.woodD, depth: 0.16, noBack: true });
  // Derazalar
  for (let y = 1.1; y < h - 2; y += 2.9) for (let x = -w / 2 + 1.3; x < w / 2 - 0.8; x += 2.3) {
    if (y < 2.9 && Math.abs(x - dx) < 1.9) continue;
    if (r.chance(0.16)) { cloth(b, r.chance(0.5) ? L.CARPET : L.IKAT, x, y - 0.35, 0.05, 1.5, 2.2); continue; }
    window_(b, x, y, r);
  }
  if (o.porch ?? (h < 5.2 && r.chance(0.6))) porch(b, w, Math.min(h - 0.4, 3.6));
  if (r.chance(0.4)) dome(b, r.range(-w * 0.2, w * 0.2), h + 0.3, -dep / 2, Math.min(w, dep) * 0.26, { ribs: 16 });
}

function window_(b, x, y, r) {
  const lit = r.chance(0.6);
  b.box(x, y - 0.08, 0.05, 1.18, 1.62, 0.12, { c: PAL.woodL });
  b.box(x, y, 0.07, 0.96, 1.42, 0.12, { c: lit ? 0xffd48a : 0x35506a, glow: lit ? 0.75 : 0, layerAll: true });
  for (let i = 1; i < 3; i++) b.box(x - 0.48 + i * 0.32, y, 0.1, 0.05, 1.42, 0.1, { c: PAL.wood });
  for (let i = 1; i < 4; i++) b.box(x, y + i * 0.355, 0.1, 0.96, 0.05, 0.1, { c: PAL.wood });
  b.box(x, y - 0.2, 0.13, 1.3, 0.12, 0.28, { c: PAL.cream });
}

/** Ayvon: o'yma ustunli soyabon */
export function porch(b, w, h, dep = 2.2) {
  b.box(0, h, dep / 2, w * 0.96, 0.28, dep + 0.3, { c: PAL.woodL, skip: '' });
  b.box(0, h + 0.28, dep / 2, w * 0.99, 0.12, dep + 0.5, { c: PAL.wood, skip: '' });
  const n = Math.max(2, Math.round(w / 2.8));
  for (let i = 0; i <= n; i++) {
    const x = -w * 0.46 + i * w * 0.92 / n;
    b.lathe(x, 0, dep, [[0.24, 0, 0xcfc4ae], [0.24, 0.2, 0xcfc4ae], [0.09, 0.24], [0.17, 0.6], [0.1, 0.9], [0.13, 1.8], [0.08, h - 0.55], [0.22, h - 0.15], [0.3, h]], 8, { c: PAL.wood });
  }
}

/** Bozor rastasi: poliz mahsulotlari, nonlar, matolar */
export function stall(b, r, w = 4.6) {
  const kind = r.int(0, 3), cols = r.pick([[0xd8433f, 0xfff4e0], [0x1f8fb8, 0xfff4e0], [0x2f9e5b, 0xfff4e0], [0xe89a24, 0xfff4e0]]);
  b.box(0, 0, 0.1, w, 0.85, 1.5, { c: PAL.woodL, layer: L.WOOD, tile: 1.6, top: PAL.wood });
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.7, 1.0]) b.box(x, 0, z, 0.1, z < 0 ? 3.1 : 2.6, 0.1, { c: PAL.wood });
  awning(b, 0, 3.1, -0.75, w + 0.4, 2.1, 0.55, cols[0], cols[1], 10);
  if (kind === 0 || kind === 1) {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 7 - k * 2; i++) melon(b, -w * 0.36 + (i + k) * w * 0.12, 0.85 + k * 0.34, 0.45 - k * 0.25, 0.24, kind, true);
  } else if (kind === 2) {
    const f = [0xc62f2f, 0xf08a24, 0xf4cf3a, 0x5fa83a];
    for (let k = 0; k < 4; k++) { const x = -w * 0.36 + k * w * 0.24; b.box(x, 0.85, 0.3, w * 0.2, 0.16, 0.9, { c: 0xb98a55 }); for (let i = 0; i < 9; i++) b.ball(x + r.range(-0.3, 0.3), 1.08 + r.range(0, 0.1), 0.3 + r.range(-0.3, 0.3), 0.12, 0.12, 0.12, { seg: 5, rows: 3, c: f[k], top: mixHex(f[k], 0xffffff, 0.25) }); }
  } else {
    for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) { b.push(-w * 0.36 + k * w * 0.18, 0.9 + j * 0.02, 0.05 + j * 0.55, 0, 1, 0.5); b.lathe(0, 0, 0, [[0.27, 0, 0xb5651d], [0.29, 0.06, 0xdc9a45], [0.2, 0.1, 0xe9b863], [0.12, 0.05, 0xc97f33], [0.01, 0.05, 0xc97f33]], 9, {}); b.pop(); }
  }
  if (r.chance(0.7)) person(b, r.range(-w * 0.3, w * 0.3), 0, -0.9, 0, r);
}

// ---------- Zamonaviy shahar ----------

const CELL = 3.3;
export function tower(b, r, w, h, dep, o = {}) {
  const st = o.style ?? r.pick(['PANJARA', 'FLATS', 'GLASS']);
  const base = 4.4, c = st === 'GLASS' ? 0xffffff : r.pick([0xfaf6ec, 0xf2e3c6, 0xe9eef0, 0xf5dcc4, 0xdfeaf0]);
  const cols = Math.max(2, Math.round(w / CELL)), rows = Math.max(2, Math.round((h - base) / CELL));
  const H = rows * CELL;
  b.box(0, base, -dep / 2, w, H, dep, { c, layer: L[st], fit: [cols / 4, rows / 4], skip: 'bkrl' });
  const sideC = Math.max(1, Math.round(dep / CELL));
  if (o.mural) {
    for (const s of [-1, 1]) b.quad([s * w / 2, base, s > 0 ? 0 : -dep], [s * w / 2, base, s > 0 ? -dep : 0], [s * w / 2, base + H, s > 0 ? -dep : 0], [s * w / 2, base + H, s > 0 ? 0 : -dep], { layer: L.MURAL, uv: [0, 0, 1, Math.max(1, Math.round(H / dep))] });
  } else b.box(0, base, -dep / 2, w, H, dep, { c, layer: L[st], fit: [sideC / 4, rows / 4], skip: 'bkft' });
  // Birinchi qavat: do'konlar
  b.box(0, 0, -dep / 2, w - 0.3, base, dep - 0.3, { c: 0xcfc9bd, layer: L.MARBLE, tile: 4, ao: 0.3, skip: 'bk' });
  b.box(0, base - 0.35, -dep / 2 + 0.2, w + 0.5, 0.45, dep + 0.8, { c: 0xffffff, layer: L.BAND, fit: [Math.round(w / 1.8), 1], skip: '' });
  const n = Math.max(1, Math.floor(w / 4.2)), names = ['OSHXONA', 'KITOBLAR', 'DORIXONA', 'GULLAR', 'CHOYXONA', 'SHIRINLIKLAR', 'NON'];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * w / n;
    b.arch(x, 0, 0.05, w / n - 0.3, 3.3, w / n - 1.2, 2.9, 0.3, { c: 0xf3efe6, inner: 0xd9d2c2, back: 0xffe2a8, backGlow: 0.55, depth: 0.25, noBack: true });
    b.box(x, 0, -0.02, 0.08, 2.4, 0.1, { c: 0x37434d });
    board(b, r.pick(names), x, 3.18, 0.4, Math.min(3, w / n - 0.8), 0.72);
    if (r.chance(0.5)) awning(b, x, 2.95, 0.22, w / n - 0.7, 1.1, 0.35, r.pick([0xd8433f, 0x1f8fb8, 0x2f9e5b]), 0xffffff, 6);
  }
  // Tom
  const y = base + H;
  b.box(0, y, -dep / 2, w + 0.4, 0.5, dep + 0.4, { c: 0xffffff, layer: st === 'GLASS' ? 0 : L.BAND, fit: [Math.round(w / 2), 1], skip: 'b' });
  if (st === 'GLASS') { b.box(0, y + 0.5, -dep / 2, w * 0.6, 2.2, dep * 0.6, { c: 0xdce8ee, layer: L.GLASS, fit: [1, 0.3] }); b.cyl(0, y + 2.7, -dep / 2, 0.12, 0.03, 5, 5, { c: PAL.steel }); b.ball(0, y + 7.6, -dep / 2, 0.16, 0.16, 0.16, { seg: 5, rows: 3, c: 0xff4040, glow: 1 }); }
  else for (let i = 0; i < 3; i++) b.box(r.range(-w * 0.35, w * 0.35), y + 0.5, -dep / 2 + r.range(-2, 2), r.range(1, 2.2), r.range(0.6, 1.6), 1.4, { c: 0xc9ced2, layer: L.RIB, tile: 1 });
}

/** Kitobdek ochilgan, panjarali mehmonxona binosi */
export function slab(b, w = 26, h = 40) {
  const rows = Math.round(h / CELL);
  for (const s of [-1, 1]) {
    b.push(s * w * 0.25, 3.5, 0, s * -0.22);
    b.box(0, 0, -3, w * 0.52, rows * CELL, 6, { c: 0xf6f1e4, layer: L.PANJARA, fit: [Math.round(w * 0.52 / CELL) / 4, rows / 4], skip: 'bk' });
    b.pop();
  }
  b.box(0, 0, -2, w * 0.94, 3.5, 9, { c: 0xe8e0cf, layer: L.MARBLE, tile: 4 });
  b.box(0, 3.5, 1.5, w * 0.5, 0.5, 6, { c: 0xffffff, layer: L.BAND, fit: [6, 1], skip: '' });
}

export function busStop(b, r) {
  b.box(0, 2.5, 0, 4.4, 0.14, 1.7, { c: 0x1f8fb8, skip: '' });
  for (const x of [-2, 2]) b.box(x, 0, -0.7, 0.1, 2.5, 0.1, { c: PAL.steel });
  b.box(0, 0.4, -0.74, 4, 1.9, 0.05, { c: 0xbfe0ea, layer: L.GLASS, fit: [1, 0.3], skip: '' });
  bench(b, 0, 0, -0.2, 0, 3);
  board(b, 'TOSHKENT', 0, 2.62, 0.8, 2.6, 0.55);
  if (r.chance(0.8)) person(b, 1.2, 0, 0.5, r.range(-1, 1), r);
}

export function billboard(b, text, layer) {
  for (const x of [-1.6, 1.6]) b.box(x, 0, -0.2, 0.18, 4, 0.18, { c: PAL.dark });
  if (layer) { b.box(0, 3.4, -0.1, 5.2, 3, 0.2, { c: 0x2b3138, skip: '' }); cloth(b, layer, 0, 3.5, 0.02, 5, 2.8); } else board(b, text, 0, 3.4, 0, 5, 2.4);
}

// ---------- Yo'l to'shamasi ----------

export function rails(b, o = {}) {
  const T = CHUNK, y = o.y ?? 0;
  for (const X of LANE_X) {
    for (const s of [-0.72, 0.72]) {
      b.box(X + s, y - 0.02, -T / 2, 0.075, 0.13, T, { c: 0x8d979f, top: 0xe3eaee, seg: 8 });
    }
    if (o.sleepers !== false) for (let i = 0; i < T / 1.25; i++) b.box(X, y - 0.06, -(i + 0.5) * 1.25, 2.15, 0.09, 0.3, { c: o.sc ?? 0x7a5a3c, top: o.st ?? 0x9b7a55 });
  }
}

export function ground(b, x0, x1, y, layer, c, tile = 4) {
  const seg = 8, d = CHUNK / seg;
  for (let i = 0; i < seg; i++) b.quad([x0, y, -i * d], [x1, y, -i * d], [x1, y, -(i + 1) * d], [x0, y, -(i + 1) * d], { c, layer, uv: [x0 / tile, i * d / tile, x1 / tile, (i + 1) * d / tile] });
}

export function strip(b, x, y, w, h, o) { b.box(x, y, -CHUNK / 2, w, h, CHUNK, { seg: 8, ...o }); }
