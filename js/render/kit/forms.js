import { mixHex } from '../builder.js';
import { L } from '../textures.js';

// O'zbek me'morchiligi bo'laklari. Hammasi "old tomoni +z ga qaragan" holda yasaladi:
// x — ko'cha bo'ylab, y — tepaga, z < 0 — bino ichkarisi. Joylashtirish: layout.side().

export const C = {
  brick: 0xdcb98b, brickD: 0xb98f5f, adobe: 0xdcc39a, adobeD: 0xb89a6e, cream: 0xf3e6c8, plaster: 0xf4ecdc,
  azure: 0x1f63b8, turq: 0x17a3a6, cobalt: 0x173f8f, gold: 0xe0b13a, white: 0xf8f5ee,
  wood: 0x8a5a33, woodD: 0x5a381f, woodL: 0xb98652, stone: 0xb9b2a5, dark: 0x2a2d33, glass: 0x9fc4d8,
};
const lerp = (a, b, t) => a + (b - a) * t;
const shade = (c, k) => mixHex(c, 0x000000, k);
const TAU = Math.PI * 2;

// ---------- Gumbazlar ----------

const DOME = {
  hemi: (r) => [[r, 0, 0.82], [r * 0.985, r * 0.2, 0.86], [r * 0.93, r * 0.4, 0.9], [r * 0.82, r * 0.6, 0.95], [r * 0.62, r * 0.8, 1], [r * 0.34, r * 0.95, 1], [0.01, r, 1]],
  melon: (r) => [[r * 0.9, 0, 0.78], [r * 1.03, r * 0.18, 0.85], [r * 1.08, r * 0.38, 0.92], [r * 1.03, r * 0.6, 0.97], [r * 0.88, r * 0.84, 1], [r * 0.62, r * 1.06, 1], [r * 0.32, r * 1.26, 1], [0.02, r * 1.42, 1]],
  onion: (r) => [[r * 0.92, 0, 0.8], [r * 1.05, r * 0.25, 0.88], [r * 1.0, r * 0.52, 0.95], [r * 0.78, r * 0.8, 1], [r * 0.42, r * 1.04, 1], [r * 0.12, r * 1.24, 1], [0.01, r * 1.36, 1]],
  low: (r) => [[r, 0, 0.84], [r * 0.95, r * 0.14, 0.9], [r * 0.8, r * 0.3, 0.96], [r * 0.52, r * 0.42, 1], [0.01, r * 0.48, 1]],
  cone: (r) => [[r, 0, 0.85], [r * 0.6, r * 0.5, 0.95], [0.01, r * 1.15, 1]],
};

/** o: { r, kind, c, drum, drumLayer, base, ribs, layer, gloss, finial, seg } */
export function dome(b, x, y, z, o = {}) {
  const r = o.r ?? 4, c = o.c ?? C.azure, kind = o.kind ?? 'hemi', seg = o.seg ?? (r > 3 ? 22 : r > 1.2 ? 14 : 10);
  let yy = y;
  if (o.base) { b.lathe(x, yy, z, [[r * 1.14, 0], [r * 1.14, o.base]], 8, { c: o.baseC ?? C.brick, layer: L.BRICK, repU: 8, repV: o.base / 2.4, hard: true }); yy += o.base; }
  if (o.drum) {
    b.lathe(x, yy, z, [[r, 0], [r, o.drum]], seg, { c: o.drumC ?? 0xffffff, layer: o.drumLayer ?? L.KUFIC, repU: Math.max(4, Math.round(r * 2.4)), repV: o.drum / 1.7, gloss: 0.3, hard: true });
    b.lathe(x, yy + o.drum, z, [[r * 1.02, 0], [r * 1.07, 0.18], [r * 1.07, 0.32], [r, 0.38]], seg, { c: o.ring ?? C.cream, hard: true });
    yy += o.drum + 0.38;
  }
  const P = DOME[kind](r).map(([q, h, k]) => [q, h, shade(c, 1 - k)]);
  b.lathe(x, yy, z, P, seg, { c, ribs: kind === 'melon' ? (o.ribs ?? 30) : (o.ribs ?? 0), ribAmp: 0.05, layer: o.layer ?? 0, repU: o.repU ?? Math.round(r * 3), repV: o.repV ?? 2, gloss: o.gloss ?? (o.layer === L.BRICK ? 0 : 0.6) });
  const top = yy + P[P.length - 1][1];
  if (o.finial !== false) {
    b.cyl(x, top - 0.08, z, r * 0.03 + 0.02, r * 0.02 + 0.015, r * 0.3 + 0.3, 5, { c: C.gold, gloss: 0.8, metal: 0.7 });
    b.ball(x, top + r * 0.14 + 0.1, z, r * 0.05 + 0.05, r * 0.05 + 0.05, r * 0.05 + 0.05, { seg: 6, rows: 4, c: C.gold, gloss: 0.8, metal: 0.7 });
  }
  return top;
}

// ---------- Minoralar ----------

/** o: { h, r0, r1, kind: 'slim'|'kalyan'|'banded'|'kalta'|'chor', dome, seg } */
export function minaret(b, x, z, o = {}) {
  const kind = o.kind ?? 'slim', seg = o.seg ?? 12;
  if (kind === 'kalyan') {
    const h = o.h ?? 34, r0 = o.r0 ?? 2.2, r1 = o.r1 ?? 1.35, top = h * 0.8;
    b.lathe(x, 0, z, [[r0 * 1.08, 0], [r0 * 1.08, 1.2]], seg, { c: C.brickD, layer: L.BRICK, repU: 8, repV: 0.5, hard: true });
    const n = 7;
    for (let i = 0; i < n; i++) {
      const y0 = 1.2 + (top - 1.2) * i / n, y1 = 1.2 + (top - 1.2) * (i + 1) / n, ra = lerp(r0, r1, i / n), rb = lerp(r0, r1, (i + 1) / n), ring = 0.55;
      b.lathe(x, y0, z, [[ra, 0], [rb + (ra - rb) * ring / (y1 - y0), y1 - y0 - ring]], seg, { c: C.brick, layer: i % 2 ? L.BRICKPAT : L.BRICK, repU: 7, repV: (y1 - y0) / 2.2 });
      b.lathe(x, y1 - ring, z, [[rb * 1.03, 0], [rb * 1.03, ring]], seg, { c: 0xffffff, layer: L.KUFIC, repU: 9, repV: 0.3, gloss: 0.3, hard: true });
    }
    b.lathe(x, top, z, [[r1, 0], [r1 * 1.38, 1.1]], seg, { c: 0xffffff, layer: L.MUQARNAS, repU: 9, repV: 1 });
    b.lathe(x, top + 1.1, z, [[r1 * 1.22, 0], [r1 * 1.22, 2.6]], seg, { c: C.brick, layer: L.PANJARA, repU: 8, repV: 1, glow: 0.15 });
    b.lathe(x, top + 3.7, z, [[r1 * 1.36, 0], [r1 * 1.36, 0.45], [r1 * 1.1, 0.7], [r1 * 0.8, 0.9]], seg, { c: 0xffffff, layer: L.KUFIC, repU: 9, repV: 0.3, hard: true });
    dome(b, x, top + 4.6, z, { r: r1 * 0.78, kind: 'hemi', c: C.brickD, layer: L.BRICK, finial: true, seg });
    return;
  }
  if (kind === 'banded') {
    const h = o.h ?? 32, r0 = o.r0 ?? 2.1, r1 = o.r1 ?? 0.95, top = h * 0.84, n = 11;
    const band = [[C.turq, 0, 0.6], [C.brick, L.BRICK, 0], [0xffffff, L.KUFIC, 0.3], [C.brick, L.BRICK, 0], [C.turq, L.MAJOLICA, 0.5]];
    for (let i = 0; i < n; i++) {
      const y0 = top * i / n, y1 = top * (i + 1) / n, [c, layer, gloss] = band[i % band.length];
      b.lathe(x, y0, z, [[lerp(r0, r1, i / n), 0], [lerp(r0, r1, (i + 1) / n), y1 - y0]], seg, { c, layer, repU: 8, repV: (y1 - y0) / 1.6, gloss, hard: true });
    }
    b.lathe(x, top, z, [[r1, 0], [r1 * 1.5, 0.8]], seg, { c: 0xffffff, layer: L.MUQARNAS, repU: 8, repV: 1 });
    b.lathe(x, top + 0.8, z, [[r1 * 1.3, 0], [r1 * 1.3, 2.2]], seg, { c: 0xffffff, layer: L.PANJARA, repU: 8, repV: 1 });
    b.lathe(x, top + 3.0, z, [[r1 * 1.42, 0], [r1 * 1.42, 0.3]], seg, { c: C.cream, hard: true });
    dome(b, x, top + 3.3, z, { r: r1 * 1.1, kind: 'hemi', c: C.turq, seg });
    return;
  }
  if (kind === 'kalta') {
    const h = o.h ?? 15, r0 = o.r0 ?? 4.2, r1 = r0 * 0.84, n = 9;
    const band = [[0xffffff, L.MAJOLICA, 0.5], [C.turq, 0, 0.7], [0xffffff, L.GIRIH, 0.4], [C.cobalt, 0, 0.6], [0xffffff, L.KUFIC, 0.3], [C.turq, 0, 0.7]];
    b.lathe(x, 0, z, [[r0 * 1.04, 0], [r0 * 1.04, 1]], 20, { c: C.brickD, layer: L.BRICK, repU: 14, repV: 0.5, hard: true });
    for (let i = 0; i < n; i++) {
      const y0 = 1 + (h - 1) * i / n, y1 = 1 + (h - 1) * (i + 1) / n, [c, layer, gloss] = band[i % band.length];
      b.lathe(x, y0, z, [[lerp(r0, r1, i / n), 0], [lerp(r0, r1, (i + 1) / n), y1 - y0]], 22, { c, layer, repU: 14, repV: (y1 - y0) / 1.8, gloss, hard: true });
    }
    b.lathe(x, h, z, [[r1, 0], [r1 * 1.03, 0.3], [r1 * 0.96, 0.5]], 22, { c: C.brickD, hard: true }); b.disc(x, h + 0.5, z, r1 * 0.96, 22, { c: C.adobeD });
    return;
  }
  if (kind === 'chor') {
    const h = o.h ?? 7, r0 = o.r0 ?? 0.95;
    b.lathe(x, 0, z, [[r0, 0], [r0 * 0.95, h]], 10, { c: C.brick, layer: L.BRICK, repU: 4, repV: h / 2.2 });
    for (const y of [h * 0.35, h * 0.7]) b.lathe(x, y, z, [[r0 * 1.02, 0], [r0 * 1.02, 0.35]], 10, { c: 0xffffff, layer: L.KUFIC, repU: 5, repV: 0.2, hard: true });
    b.lathe(x, h, z, [[r0 * 1.08, 0], [r0 * 1.12, 0.3]], 10, { c: C.cream, hard: true });
    dome(b, x, h + 0.3, z, { r: r0 * 1.05, kind: 'hemi', c: C.turq, seg: 12 });
    return;
  }
  // slim — Registon burchak minoralari: girih koshinli silindr, fonus va qovurg'ali gumbazcha
  const h = o.h ?? 26, r0 = o.r0 ?? 1.3, r1 = o.r1 ?? 1.12, top = h * 0.86;
  b.lathe(x, 0, z, [[r0 * 1.08, 0], [r0 * 1.08, 1.6]], seg, { c: C.brickD, layer: L.BRICK, repU: 6, repV: 0.7, hard: true });
  b.lathe(x, 1.6, z, [[r0, 0], [r1, top - 1.6]], seg, { c: 0xffffff, layer: L.GIRIH, repU: 5, repV: (top - 1.6) / 2.6, gloss: 0.35 });
  for (const k of [0.35, 0.62, 0.9]) b.lathe(x, 1.6 + (top - 1.6) * k, z, [[lerp(r0, r1, k) * 1.03, 0], [lerp(r0, r1, k) * 1.03, 0.5]], seg, { c: 0xffffff, layer: L.KUFIC, repU: 7, repV: 0.3, gloss: 0.3, hard: true });
  b.lathe(x, top, z, [[r1, 0], [r1 * 1.42, 0.9]], seg, { c: 0xffffff, layer: L.MUQARNAS, repU: 8, repV: 1 });
  b.lathe(x, top + 0.9, z, [[r1 * 1.2, 0], [r1 * 1.2, 2.1]], seg, { c: 0xffffff, layer: L.PANJARA, repU: 8, repV: 1 });
  b.lathe(x, top + 3.0, z, [[r1 * 1.34, 0], [r1 * 1.34, 0.3]], seg, { c: C.cream, hard: true });
  dome(b, x, top + 3.3, z, { r: r1 * 1.05, kind: o.dome ?? 'melon', c: o.domeC ?? C.turq, ribs: 14, seg });
}

// ---------- Peshtoq (katta ravoqli darvoza) ----------

/** o: { w, h, d, ow, oh, depth, face, frame, niche, back, turrets, body, broken, c, crown } */
export function portal(b, o = {}) {
  const w = o.w ?? 12, h = o.h ?? 16, d = o.d ?? 2, ow = o.ow ?? w * 0.5, oh = o.oh ?? h * 0.66, dep = o.depth ?? 3.2;
  const fw = o.fw ?? Math.min(1.15, w * 0.085);
  b.arch(0, 0, 0, w, h, ow, oh, d, { c: o.c ?? 0xffffff, layer: o.face ?? L.GIRIH, tile: o.tile ?? 2.3, innerLayer: o.niche ?? L.MUQARNAS, innerTile: 1.8, inner: 0xffffff, back: o.open ? undefined : o.backC ?? 0xffffff, backLayer: o.back ?? L.MAJOLICA, backTile: 2.2, depth: dep, n: 10, noBack: true, noTop: !!o.broken, gloss: 0.35 });
  const fz = d / 2 + 0.07;
  for (const s of [-1, 1]) b.box(s * (w / 2 - fw / 2), 0, fz, fw, h - (o.broken ? h * 0.25 : 0), 0.32, { c: 0xffffff, layer: o.frame ?? L.KUFIC, fit: [1, Math.round(h / fw / 1.3)], skip: 'bk', gloss: 0.3 });
  if (!o.broken) b.box(0, h - fw, fz, w - fw * 2, fw, 0.32, { c: 0xffffff, layer: o.frame ?? L.KUFIC, fit: [Math.round(w / fw / 1.3), 1], skip: 'bk', gloss: 0.3 });
  // ravoq atrofidagi yupqa hoshiya
  b.box(0, oh + 0.15, fz - 0.02, ow + 1.2, 0.36, 0.2, { c: C.cream, skip: 'bk' });
  const back = -dep + d / 2;
  if (!o.open) b.box(0, 0, back + 0.07, Math.min(2.4, ow * 0.42), Math.min(3.8, oh * 0.38), 0.14, { c: C.wood, layer: L.CARVE, fit: [1, 2], skip: 'bk' });
  if (!o.broken) b.box(0, h, -0.1, w + 0.4, 0.75, d + 0.5, { c: o.crown ?? C.cream, layer: L.KUFIC, fit: [Math.round(w / 1.5), 1], skip: 'b', gloss: 0.2 });
  else for (let i = 0; i < 7; i++) { const x = -w / 2 + (i + 0.5) * w / 7; b.box(x, h, 0, w / 7 + 0.05, 0.4 + Math.abs(Math.sin(i * 2.7)) * 1.6, d, { c: C.brick, layer: L.BRICK, tile: 2.4, skip: 'b' }); }
  if (o.turrets !== false) for (const s of [-1, 1]) turret(b, s * (w / 2 + 0.05), d / 2 - 0.45, h + (o.broken ? -h * 0.2 : 1.8), 0.5, o);
  if (o.body) {
    const bw = o.body.w ?? w + 10, bh = o.body.h ?? h * 0.6, bd = o.body.d ?? 10;
    b.box(0, 0, -d / 2 - bd / 2, bw, bh, bd, { c: o.bodyC ?? C.brick, layer: L.BRICK, tile: 2.5, ao: 0.25, skip: 'b' });
    b.box(0, bh, -d / 2 - bd / 2, bw + 0.3, 0.5, bd + 0.3, { c: 0xffffff, layer: L.KUFIC, fit: [Math.round(bw / 1.4), 1], skip: 'b' });
  }
}

/** Guldasta: peshtoq burchagidagi kichik minora */
export function turret(b, x, z, h, r, o = {}) {
  b.lathe(x, 0, z, [[r, 0], [r * 0.9, h - 1.6]], 10, { c: 0xffffff, layer: o.turretLayer ?? L.KUFIC, repU: 3, repV: (h - 1.6) / 1.4, gloss: 0.3 });
  b.lathe(x, h - 1.6, z, [[r * 0.9, 0], [r * 1.3, 0.35], [r * 1.3, 0.55], [r * 1.05, 0.62], [r * 1.05, 1.35], [r * 1.25, 1.45], [r * 1.2, 1.6]], 10, { c: C.cream, hard: true });
  dome(b, x, h, z, { r: r * 1.1, kind: 'melon', c: o.turretDome ?? C.turq, ribs: 12, seg: 10 });
}

// ---------- Ravoqlar, devorlar ----------

/** Madrasa hujralari: bir yoki ikki qavatli ravoqli fasad */
export function arcade(b, w, h, o = {}) {
  const floors = o.floors ?? 2, n = Math.max(1, Math.round(w / (o.bay ?? 3.5))), q = w / n, fh = h / floors, c = o.c ?? C.brick;
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    b.arch(-w / 2 + (i + 0.5) * q, f * fh, 0, q, fh, q * 0.6, fh * 0.74, 0.6, { c, layer: o.face ?? L.BRICK, tile: 2.6, inner: C.cream, innerLayer: o.niche, back: o.backC ?? 0xffffff, backLayer: o.back ?? L.PANJARA, backTile: 1.7, depth: 0.85, noBack: true, noSides: true, noTop: true, ao: f ? 0 : 0.22, n: 6 });
  }
  for (let f = 1; f <= floors; f++) b.box(0, f * fh - 0.34, 0.12, w, 0.38, 0.46, { c: 0xffffff, layer: o.band ?? L.KUFIC, fit: [Math.round(w / 1.3), 1], skip: 'bk', gloss: 0.25 });
  if (o.body !== false) b.box(0, 0, -(o.dep ?? 6) / 2 - 0.3, w, h, o.dep ?? 6, { c, layer: L.BRICK, tile: 2.6, skip: 'bf', ao: 0.25 });
}

/** Xiva devori: qiya yuz, dumaloq tishlar. Devor x bo'ylab, old yuzi z = 0 da */
export function wallCren(b, len, h, o = {}) {
  const bat = o.bat ?? h * 0.16, dep = o.dep ?? 3.4, c = o.c ?? C.adobe;
  b.quad([-len / 2, 0, 0], [len / 2, 0, 0], [len / 2, h, -bat], [-len / 2, h, -bat], { c: shade(c, 0.2), top: c, layer: L.ADOBE, tile: 3.2 });
  b.quad([-len / 2, h, -bat], [len / 2, h, -bat], [len / 2, h, -dep], [-len / 2, h, -dep], { c: mixHex(c, 0xffffff, 0.08) });
  const n = Math.max(2, Math.round(len / 1.75));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * len / n;
    b.box(x, h, -bat - 0.36, 1.08, 0.8, 0.72, { c, layer: L.ADOBE, tile: 2.2, skip: 'b' });
    b.ball(x, h + 0.8, -bat - 0.36, 0.54, 0.44, 0.36, { seg: 8, rows: 4, c });
    if (o.slits && i % 2) b.quad([x - 0.08, h * 0.55, -bat * 0.45 + 0.02], [x + 0.08, h * 0.55, -bat * 0.45 + 0.02], [x + 0.08, h * 0.75, -bat * 0.62 + 0.02], [x - 0.08, h * 0.75, -bat * 0.62 + 0.02], { c: 0x3a2a1c });
  }
}

/** Qiya, uchi torayib boruvchi dumaloq burj */
export function bastion(b, x, z, r, h, o = {}) {
  const c = o.c ?? C.adobe;
  b.lathe(x, 0, z, [[r, 0, shade(c, 0.22)], [r * 0.9, h * 0.35], [r * 0.78, h, c]], 14, { c, layer: L.ADOBE, repU: Math.max(3, Math.round(r * 1.8)), repV: h / 3.2 });
  b.disc(x, h, z, r * 0.78, 14, { c: mixHex(c, 0xffffff, 0.08) });
  const n = Math.max(4, Math.round(r * 3));
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    b.at(x + Math.sin(a) * r * 0.7, h, z + Math.cos(a) * r * 0.7, a, () => { b.box(0, 0, 0, 0.95, 0.72, 0.6, { c, skip: 'b' }); b.ball(0, 0.72, 0, 0.48, 0.4, 0.3, { seg: 7, rows: 4, c }); });
  }
}

// ---------- Yog'och: ustun, ayvon, darvoza ----------

/** Xivacha o'ymakor ustun: tagida ko'zachasimon "qo'ziqorin" */
export function column(b, x, y, z, h, o = {}) {
  const c = o.colC ?? C.wood;
  b.lathe(x, y, z, [[0.22, 0, shade(c, 0.3)], [0.28, 0.12], [0.32, 0.34], [0.22, 0.6], [0.14, 0.74], [0.12, h * 0.88], [0.17, h * 0.95], [0.28, h]], 8, { c, layer: L.CARVE, repU: 1, repV: 2.4 });
}

export function aivan(b, w, dep, h, o = {}) {
  b.box(0, 0, -dep / 2, w, 0.42, dep, { c: o.floor ?? C.stone, topLayer: L.SLABS, layer: L.STONE, tile: 1.6, skip: 'b' });
  const n = Math.max(2, Math.round(w / 2.7) + 1);
  for (let i = 0; i < n; i++) column(b, -w / 2 + 0.35 + i * (w - 0.7) / (n - 1), 0.42, -0.35, h - 0.95, o);
  b.box(0, h - 0.53, -0.35, w + 0.2, 0.34, 0.38, { c: o.beam ?? C.woodD, layer: L.CARVE, fit: [Math.round(w / 1.2), 1], skip: 'b' });
  b.quad([w / 2, h - 0.2, -dep], [-w / 2, h - 0.2, -dep], [-w / 2, h - 0.2, 0.1], [w / 2, h - 0.2, 0.1], { c: o.ceil ?? 0xffffff, layer: o.ceilLayer ?? L.CARVE, tile: 1.4 });
  b.box(0, h - 0.2, -dep / 2 + 0.15, w + 0.7, 0.22, dep + 0.6, { c: o.roof ?? C.woodD, skip: '' });
}

export function darvoza(b, w = 3.4, h = 3.6, o = {}) {
  for (const s of [-1, 1]) b.box(s * (w / 2 + 0.22), 0, 0, 0.44, h + 0.35, 0.5, { c: C.woodD, skip: 'b' });
  for (const s of [-1, 1]) b.box(s * w / 4, 0, 0.06, w / 2 - 0.05, h, 0.12, { c: o.c ?? C.wood, layer: L.CARVE, fit: [1, 2], skip: 'bk' });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(s * w / 4, 0.35 + i * h / 5.2, 0.14, w / 2 - 0.3, 0.05, 0.04, { c: 0x2a2420, skip: 'b' });
  b.box(0, h + 0.05, 0, w + 1, 0.38, 0.62, { c: C.woodD, layer: L.CARVE, fit: [3, 1], skip: 'b' });
  b.box(0, h + 0.43, 0.12, w + 1.5, 0.14, 1.35, { c: o.roof ?? C.woodD, skip: '' });
}

// ---------- Uylar ----------

// Uslublar: devor qatlami va ranglari, deraza, tom
export const HOUSE = {
  adobe:   { layer: L.ADOBE, walls: [0xdcc39a, 0xd6b98e, 0xe2cba4, 0xcfb084], trims: [C.woodD, 0x6b4a2c], plinth: 0xb39a74, win: 'small', roof: 'flat' },
  brick:   { layer: L.BRICK, walls: [0xdcb98b, 0xe2c299, 0xd3ad7e], trims: [C.turq, C.cobalt, C.woodD], plinth: 0xb48f62, win: 'arched', roof: 'flat' },
  mahalla: { layer: L.PLASTER, walls: [0xf4ecdc, 0xeee2c6, 0xf6efe2, 0xe8dcc2, 0xf0e4d0], trims: [0x2f6fb5, 0x2a9d8f, 0x3a7d44, 0x7a4a2a], plinth: 0x9a8f80, win: 'wood', roof: 'tin' },
  stone:   { layer: L.STONE, walls: [0xd8d0c2, 0xcfc4b2, 0xe0d8ca], trims: [C.woodD, 0x6b4a2c], plinth: 0x8a8378, win: 'small', roof: 'logs' },
  village: { layer: L.PLASTER, walls: [0xfaf6ee, 0xf0f4f2, 0xf6efe0, 0xe8f0f4], trims: [0x2f6fb5, 0x2a9d8f, 0x3d8b4a], plinth: 0x8f8a80, win: 'wood', roof: 'tin' },
  modern:  { layer: L.FLATS, walls: [0xf0ece4, 0xe6e2da, 0xeadfd0], trims: [0x6b7a86, 0x445566], plinth: 0x8a8a8a, win: 'none', roof: 'flat' },
};
const ROOFS = [0x3d7d4a, 0x2f6fb5, 0xa33a2f, 0x9aa3a8, 0x2a8a86];

export function house(b, r, w, h, dep, o = {}) {
  const S = HOUSE[o.style ?? 'mahalla'], c = o.c ?? r.pick(S.walls), trim = o.trim ?? r.pick(S.trims), win = o.win ?? S.win;
  b.box(0, 0, -dep / 2, w, 0.55, dep, { c: S.plinth, layer: L.STONE, tile: 1.6, skip: 'b' });
  b.box(0, 0.55, -dep / 2, w, h - 0.55, dep, { c, layer: S.layer, tile: S.layer === L.FLATS ? 6.6 : 3, tileV: S.layer === L.FLATS ? 6.6 : undefined, v0: 0.55, ao: 0.2, aoH: 1.3, skip: 'b' });
  if (win !== 'none') {
    const floors = Math.max(1, Math.round((h - 0.55) / 3.3)), fh = (h - 0.55) / floors, n = Math.max(1, Math.floor(w / 2.7)), dx = w / n;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * dx, y = 0.55 + f * fh;
      if (f === 0 && o.door !== false && i === Math.floor(n / 2)) doorway(b, x, y, trim, o);
      else windowAt(b, x, y + fh * 0.3, win, trim, r);
    }
  }
  roof(b, w, h, dep, o.roof ?? S.roof, r, c, o);
}

function doorway(b, x, y, trim, o) {
  b.box(x, y, 0.02, 1.5, 2.45, 0.14, { c: o.doorC ?? C.wood, layer: L.CARVE, fit: [1, 2], skip: 'bk' });
  b.box(x, y + 2.45, 0.05, 1.8, 0.22, 0.24, { c: trim, skip: 'b' });
  b.box(x, y - 0.25, 0.4, 1.9, 0.25, 0.8, { c: 0xb8ad9c, skip: 'b' });
}

function windowAt(b, x, y, kind, trim, r) {
  if (kind === 'small') {
    b.box(x, y + 0.2, 0.02, 0.8, 0.9, 0.06, { c: 0x3d2c1e, layer: L.PANJARA, fit: [1, 1], skip: 'bk' });
    b.box(x, y + 1.1, 0.05, 1.1, 0.14, 0.2, { c: C.woodD, skip: 'b' });
    return;
  }
  if (kind === 'arched') {
    b.arch(x, y, 0.06, 1.5, 1.9, 1.0, 1.6, 0.12, { c: trim, back: 0x22303a, backLayer: L.GLASS, backTile: 1.2, depth: 0.2, noBack: true, n: 4 });
    return;
  }
  // wood: rangli romli deraza va ochiq darcha
  b.box(x, y, 0.02, 1.2, 1.45, 0.08, { c: 0xffffff, layer: L.GLASS, fit: [1, 1], skip: 'bk', gloss: 0.6 });
  b.box(x, y - 0.1, 0.06, 1.42, 0.1, 0.24, { c: 0xf2efe8, skip: 'b' });
  b.box(x, y + 1.45, 0.06, 1.42, 0.1, 0.16, { c: trim, skip: 'b' });
  for (const s of [-1, 1]) b.box(x + s * 0.68, y, 0.05, 0.08, 1.45, 0.12, { c: trim, skip: 'b' });
  if (r.chance(0.6)) for (const s of [-1, 1]) b.box(x + s * 0.98, y, 0.08, 0.5, 1.45, 0.05, { c: trim, layer: L.CARVE, fit: [1, 2], skip: 'b' });
}

function roof(b, w, h, dep, kind, r, wall, o) {
  if (kind === 'tin') {
    const rc = o.roofC ?? r.pick(ROOFS), rise = Math.min(1.6, dep * 0.22), ov = 0.45;
    b.quad([w / 2 + ov, h, ov], [-w / 2 - ov, h, ov], [-w / 2 - ov, h + rise, -dep / 2], [w / 2 + ov, h + rise, -dep / 2], { c: shade(rc, 0.15), top: rc, layer: L.RIB, tile: 1.2 });
    b.quad([-w / 2 - ov, h, -dep - ov], [w / 2 + ov, h, -dep - ov], [w / 2 + ov, h + rise, -dep / 2], [-w / 2 - ov, h + rise, -dep / 2], { c: shade(rc, 0.3), top: rc, layer: L.RIB, tile: 1.2 });
    for (const s of [-1, 1]) b.quad(s < 0 ? [-w / 2, h, 0] : [w / 2, h, -dep], s < 0 ? [-w / 2, h, -dep] : [w / 2, h, 0], [s * w / 2, h + rise, -dep / 2], [s * w / 2, h + rise, -dep / 2], { c: wall });
    b.box(0, h - 0.18, 0.1, w + ov * 2, 0.2, 0.25, { c: 0xf6f2ea, skip: 'b' });
    return;
  }
  if (kind === 'logs') {
    b.box(0, h, -dep / 2, w + 0.3, 0.32, dep + 0.3, { c: 0x9c8a70, top: 0xb8a284, skip: 'b' });
    for (let x = -w / 2 + 0.35; x < w / 2; x += 0.62) b.at(x, h + 0.12, 0.25, 0, () => b.cyl(0, 0, 0, 0.11, 0.1, 0.4, 5, { c: 0x6f553a, top: 0xc9a77a }), 1, Math.PI / 2);
    return;
  }
  // flat: parapet
  b.box(0, h, -dep / 2, w + 0.2, 0.42, dep + 0.2, { c: mixHex(wall, 0xffffff, 0.1), skip: 'b' });
  b.box(0, h + 0.42, -dep / 2, w - 0.3, 0.02, dep - 0.3, { c: shade(wall, 0.25), skip: 'b' });
  if (o.dome) dome(b, 0, h + 0.4, -dep / 2, { r: Math.min(w, dep) * 0.28, kind: 'low', c: C.brickD, layer: L.BRICK, finial: false });
}

// ---------- Maxsus inshootlar ----------

/** Buxoro toqi: savdo gumbazlari to'plami */
export function toki(b, w = 11, o = {}) {
  const h = o.h ?? 5.2, c = o.c ?? C.brick, n = 3, q = w / n;
  for (let i = 0; i < n; i++) b.arch(-w / 2 + (i + 0.5) * q, 0, 0, q, h, q * 0.62, h * 0.76, 0.8, { c, layer: L.BRICK, tile: 2.4, inner: C.cream, back: 0xffffff, backLayer: L.CARPET, backTile: 2, depth: 1.4, noBack: true, noSides: true, noTop: true, ao: 0.25, n: 6 });
  b.box(0, 0, -w / 2 - 0.4, w, h, w - 0.4, { c, layer: L.BRICK, tile: 2.6, skip: 'bf', ao: 0.25 });
  b.box(0, h, -w / 2 + 0.1, w + 0.4, 0.5, w + 0.6, { c: C.brickD, layer: L.BRICKPAT, tile: 1.6, skip: 'b' });
  const cy = h + 0.5;
  b.lathe(0, cy, -w / 2, [[w * 0.3, 0], [w * 0.3, 1.9]], 16, { c, layer: L.BRICKPAT, repU: 10, repV: 1, hard: true });
  dome(b, 0, cy + 1.9, -w / 2, { r: w * 0.3, kind: 'low', c, layer: L.BRICK, finial: false, seg: 16 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dome(b, sx * w * 0.33, cy, -w / 2 + sz * w * 0.33, { r: w * 0.13, kind: 'low', c: C.brickD, layer: L.BRICK, finial: false, seg: 10 });
}

/** Somoniylar maqbarasi uslubida: g'isht to'qimali kub va yarim shar gumbaz */
export function samanid(b, s = 9) {
  const c = 0xe2c08e;
  b.box(0, 0, -s / 2, s, s * 0.82, s, { c, layer: L.BRICKPAT, tile: 1.6, skip: 'b', ao: 0.2 });
  b.arch(0, 0, 0.25, s * 0.5, s * 0.7, s * 0.3, s * 0.5, 0.5, { c, layer: L.BRICKPAT, tile: 1.6, back: 0x5a4028, depth: 0.9, noBack: true });
  for (const x of [-1, 1]) for (const z of [0, -s]) b.cyl(x * s / 2, 0, z, 0.55, 0.5, s * 0.82, 8, { c, layer: L.BRICK, cap: false });
  b.box(0, s * 0.82, -s / 2, s + 0.3, 0.9, s + 0.3, { c, layer: L.KUFIC, tile: 1.2, skip: 'b' });
  dome(b, 0, s * 0.82 + 0.9, -s / 2, { r: s * 0.36, kind: 'hemi', c, layer: L.BRICK, finial: false });
  for (const x of [-1, 1]) for (const z of [0, -s]) dome(b, x * s * 0.42, s * 0.82 + 0.9, z * 0.92 - (z ? 0 : -s * 0.04), { r: 0.75, kind: 'hemi', c, layer: L.BRICK, finial: false, seg: 8 });
}

/** Raboti Malik: qovurg'ali (to'lqinsimon) g'isht fasadli ulkan peshtoq */
export function rabat(b, w = 16, h = 13) {
  const c = 0xd9b07a;
  b.arch(0, 0, 0, w * 0.42, h, w * 0.26, h * 0.7, 2.2, { c, layer: L.BRICK, tile: 2.4, inner: C.cream, innerLayer: L.BRICKPAT, back: 0x5a4028, depth: 3.2, noBack: true, n: 8 });
  for (const s of [-1, 1]) {
    const x0 = s * w * 0.21, x1 = s * w * 0.5;
    b.box((x0 + x1) / 2, 0, -1.4, Math.abs(x1 - x0), h * 0.78, 2.6, { c: shade(c, 0.08), layer: L.BRICK, tile: 2.4, skip: 'b' });
    for (let i = 0; i < 6; i++) b.cyl(x0 + (x1 - x0) * (i + 0.5) / 6, 0, 0, 0.62, 0.58, h * 0.78, 8, { c, layer: L.BRICK, cap: false, repU: 1, repV: 4 });
    b.box((x0 + x1) / 2, h * 0.78, -0.5, Math.abs(x1 - x0) + 0.2, 0.6, 1.8, { c: C.brickD, layer: L.BRICKPAT, tile: 1.2, skip: 'b' });
  }
  b.box(0, h, -0.4, w * 0.44, 0.7, 2.6, { c: C.brickD, layer: L.KUFIC, fit: [6, 1], skip: 'b' });
}

/** Sardoba: suv omborining past gumbazi */
export function sardoba(b, r = 6) {
  const c = 0xd8b384;
  b.lathe(0, 0, -r, [[r * 1.05, 0], [r * 1.02, 1.3]], 20, { c: shade(c, 0.12), layer: L.BRICK, repU: 16, repV: 0.6 });
  dome(b, 0, 1.3, -r, { r, kind: 'hemi', c, layer: L.BRICK, finial: false, seg: 22 });
  b.arch(0, 0, 0.2, 2.6, 3.4, 1.4, 2.4, 0.7, { c: shade(c, 0.1), layer: L.BRICK, tile: 2, back: 0x2a2018, depth: 1.4, noBack: true });
}

/** Buddaviy stupa (Termiz, Fayoztepa) */
export function stupa(b, s = 8) {
  const c = 0xd9bf98;
  b.box(0, 0, -s / 2, s, 1.6, s, { c: shade(c, 0.12), layer: L.ADOBE, tile: 2.6, skip: 'b' });
  b.box(0, 1.6, -s / 2, s * 0.8, 1.2, s * 0.8, { c, layer: L.ADOBE, tile: 2.6, skip: 'b' });
  b.lathe(0, 2.8, -s / 2, [[s * 0.34, 0], [s * 0.34, 1.6]], 18, { c, layer: L.ADOBE, repU: 6, repV: 0.8 });
  dome(b, 0, 4.4, -s / 2, { r: s * 0.34, kind: 'hemi', c, layer: L.ADOBE, finial: false, seg: 18 });
  b.box(0, 4.4 + s * 0.34, -s / 2, 1.1, 0.9, 1.1, { c: shade(c, 0.1), skip: 'b' });
  for (let i = 0; i < 3; i++) b.cyl(0, 5.3 + s * 0.34 + i * 0.5, -s / 2, 0.9 - i * 0.25, 0.9 - i * 0.25, 0.12, 10, { c: shade(c, 0.2) });
}

/** O'tov (kigiz uy) */
export function yurt(b, r = 2.8) {
  const felt = 0xf2ebdc, band = 0xa8342a;
  b.lathe(0, 0, 0, [[r, 0], [r, 1.7]], 16, { c: felt, layer: L.ADOBE, repU: 6, repV: 0.6 });
  b.lathe(0, 1.0, 0, [[r * 1.01, 0], [r * 1.01, 0.4]], 16, { c: band, layer: L.SUZANI, repU: 6, repV: 0.3, hard: true });
  b.lathe(0, 1.7, 0, [[r * 1.04, 0, 0xe6dcc8], [r * 0.6, 0.8], [r * 0.22, 1.3, felt], [r * 0.2, 1.38]], 16, { c: felt });
  b.box(0, 0, r - 0.05, 1.1, 1.5, 0.12, { c: 0xc9762f, layer: L.CARVE, fit: [1, 1], skip: 'bk' });
}

/** Zamonaviy oynavand minora (Toshkent Siti) */
export function glassTower(b, w, h, d, o = {}) {
  b.box(0, 0, -d / 2, w, h, d, { c: o.c ?? 0xffffff, layer: L.GLASS, tile: 3.3, gloss: 0.9, skip: 'b' });
  for (let y = 3.3; y < h; y += 3.3 * 4) b.box(0, y, -d / 2, w + 0.12, 0.25, d + 0.12, { c: 0xdfe4ea, skip: 'b', gloss: 0.5 });
  b.box(0, h, -d / 2, w * 0.7, 2.4, d * 0.7, { c: 0xdfe4ea, skip: 'b' });
  if (o.spire) b.cyl(0, h + 2.4, -d / 2, 0.18, 0.04, o.spire, 6, { c: 0xe6ecef, metal: 0.8, gloss: 0.8 });
}

/** Panjarali fasad (Toshkentning modernistik binolari) */
export function panjaraBlock(b, w, h, d, o = {}) {
  b.box(0, 0, -d / 2, w, 3.2, d, { c: 0x8f8a80, layer: L.GLASS, tile: 3.2, skip: 'b' });
  b.box(0, 3.2, -d / 2, w, h - 3.2, d, { c: o.c ?? 0xf1e6d0, layer: L.PANJARA, tile: o.tile ?? 2.4, skip: 'b', ao: 0.1 });
  b.box(0, h, -d / 2, w + 0.4, 0.6, d + 0.4, { c: 0xe8dcc4, skip: 'b' });
}
