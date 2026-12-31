import { mixHex } from '../builder.js';
import { L } from '../textures.js';
import { C } from './forms.js';
import { bush } from './nature.js';
import { makeRng } from '../../logic/rng.js';

const R0 = makeRng(5);

// Ko'cha va bozor buyumlari, transport, hayvonlar, matolar. Old tomoni +z, odatda x bo'ylab.

const TAU = Math.PI * 2;
const shade = (c, k) => mixHex(c, 0x000000, k);

// ---------- Bayroq, chiroqlar, bezaklar ----------

/** O'zbekiston bayrog'i: shamolda hilpiraydi */
export function flagPole(b, x, z, h = 7, dir = 1, w = 2.2) {
  b.cyl(x, 0, z, 0.07, 0.05, h, 6, { c: 0xe8ecef, cap: false, gloss: 0.6, metal: 0.6 });
  b.ball(x, h + 0.06, z, 0.1, 0.1, 0.1, { seg: 6, rows: 4, c: C.gold, gloss: 0.8, metal: 0.8 });
  b.sheet([x, h - w * 0.5, z], [x + dir * w, h - w * 0.5, z], [x + dir * w, h - 0.05, z], [x, h - 0.05, z], 6, 2, { c: 0xffffff, layer: L.FLAG, uv: dir > 0 ? [0, 0.5, 1, 1] : [1, 0.5, 0, 1] }, (u) => u);
}

/** Yo'l ustidagi uchburchak bayroqchalar: arqon x = -half..half, z, balandlik y */
export function bunting(b, z, y, half, r, cols = [0xd8232a, 0xf6c02c, 0x1f9fd6, 0x23a455, 0xffffff, 0xe8862a]) {
  const n = Math.round(half * 2 / 0.9), sag = 0.9;
  const at = (t) => [-half + t * half * 2, y - sag * 4 * t * (1 - t)];
  const pts = []; for (let i = 0; i <= 10; i++) { const [x, yy] = at(i / 10); pts.push([x, yy, z]); }
  b.tube(pts, 0.018, 3, { c: 0x4a4038 });
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.1) / n, t1 = (i + 0.9) / n, [xa, ya] = at(t0), [xb, yb] = at(t1), xm = (xa + xb) / 2;
    b.sheet([xa, ya, z], [xb, yb, z], [xm + 0.01, (ya + yb) / 2 - 0.6, z], [xm - 0.01, (ya + yb) / 2 - 0.6, z], 1, 2, { c: r.pick(cols) }, (u, v) => v * 0.55);
  }
}

/** Ko'cha chirog'i: tile (Samarqand), brass (Buxoro fonusi), wood (qishloq), modern, flower (Namangan) */
export function lamp(b, x, z, style = 'tile', y = 0) {
  if (style === 'modern') {
    b.cyl(x, y, z, 0.13, 0.08, 8.8, 6, { c: 0xdfe5e8, cap: false, gloss: 0.5, metal: 0.5 });
    for (const s of [-1, 1]) { b.tube([[x, y + 8.6, z], [x + s * 0.5, y + 9.05, z], [x + s * 1.4, y + 9.15, z]], 0.05, 4, { c: 0xdfe5e8 }); b.box(x + s * 1.45, y + 9.02, z, 0.7, 0.1, 0.26, { c: 0xffffff, skip: '', glow: 0.95, layerAll: true }); }
    return;
  }
  if (style === 'wood') {
    b.cyl(x, y, z, 0.11, 0.09, 6.2, 5, { c: 0x6f5a44, cap: false });
    b.box(x, y + 5.7, z, 1.6, 0.1, 0.1, { c: 0x6f5a44 });
    b.tube([[x + 0.6, y + 5.7, z], [x + 0.75, y + 5.4, z]], 0.02, 3, { c: 0x333333 }); b.ball(x + 0.75, y + 5.3, z, 0.12, 0.14, 0.12, { seg: 6, rows: 4, c: 0xfff0c0, glow: 1 });
    return;
  }
  const post = style === 'brass' ? 0x3a2a1a : style === 'flower' ? 0x2f4f3f : 0x22424a;
  b.box(x, y, z, 0.5, 0.6, 0.5, { c: 0xffffff, layer: style === 'tile' ? L.GIRIH : L.STONE, fit: [1, 1], skip: 'b' });
  b.lathe(x, y + 0.6, z, [[0.16, 0], [0.09, 0.4], [0.065, 3.4]], 6, { c: post, gloss: 0.4, metal: 0.4 });
  if (style === 'brass') {
    b.tube([[x, y + 3.6, z], [x + 0.45, y + 3.85, z], [x + 0.6, y + 3.6, z]], 0.035, 4, { c: post });
    b.lathe(x + 0.6, y + 2.9, z, [[0.05, 0], [0.24, 0.12], [0.3, 0.38], [0.24, 0.62], [0.05, 0.72]], 8, { c: 0xffd08a, glow: 1 });
    b.lathe(x + 0.6, y + 2.86, z, [[0.25, 0], [0.26, 0.06]], 8, { c: C.gold, gloss: 0.8, metal: 0.8 });
    return;
  }
  for (const s of [-1, 1]) {
    b.tube([[x, y + 3.2, z], [x + s * 0.34, y + 3.55, z], [x + s * 0.52, y + 3.38, z]], 0.03, 4, { c: post });
    b.lathe(x + s * 0.52, y + 2.92, z, [[0.07, 0], [0.17, 0.12], [0.17, 0.36], [0.03, 0.5]], 6, { c: 0xffe2a6, glow: 1 });
    if (style === 'flower') bush(b, x + s * 0.52, y + 2.25, z, 0.32, R0, 0xc2185b, 0xff6fa5);
  }
  b.ball(x, y + 3.6, z, 0.09, 0.12, 0.09, { seg: 6, c: C.gold, gloss: 0.8, metal: 0.6 });
}

/** Laylak uyasi va laylak (Buxoro minoralari va ustunlarida) */
export function storkNest(b, x, y, z, ry = 0) {
  b.lathe(x, y, z, [[0.9, 0, 0x6b5235], [1.05, 0.25, 0x8a6d48], [0.95, 0.45, 0x5a4530]], 10, { c: 0x6b5235 });
  b.push(x, y + 0.45, z, ry);
  b.ball(0, 0.55, 0, 0.26, 0.24, 0.42, { seg: 8, rows: 5, c: 0xf6f6f2 });
  b.ball(0, 0.62, 0.28, 0.2, 0.12, 0.26, { seg: 6, rows: 4, c: 0x1a1a1a });
  b.tube([[0, 0.65, -0.3], [0, 0.95, -0.42], [0, 1.08, -0.4]], 0.05, 4, { c: 0xf6f6f2 });
  b.ball(0, 1.1, -0.44, 0.08, 0.08, 0.09, { seg: 6, rows: 4, c: 0xf6f6f2 });
  b.tube([[0, 1.1, -0.5], [0, 1.06, -0.78]], [0.03, 0.012], 4, { c: 0xd8452a });
  for (const s of [-0.08, 0.08]) b.tube([[s, 0.35, 0], [s, 0, 0.02]], 0.018, 3, { c: 0xd8452a });
  b.pop();
}

// ---------- Matolar ----------

/** Quritilayotgan atlas: arqondagi uzun matolar (Marg'ilon) */
export function silkLine(b, x0, x1, z, y, r, layers = [L.ADRAS, L.IKAT, L.ADRAS]) {
  b.tube([[x0, y, z], [(x0 + x1) / 2, y - 0.25, z], [x1, y, z]], 0.02, 3, { c: 0x5a4a3a });
  for (const x of [x0, x1]) b.box(x, 0, z, 0.12, y + 0.1, 0.12, { c: C.woodD });
  for (let x = x0 + 0.5; x < x1 - 0.4; x += 0.85) {
    const hh = r.range(2.2, y - 0.6), w = 0.62, sag = 0.25 * (1 - ((x - x0) / (x1 - x0) * 2 - 1) ** 2);
    b.sheet([x - w / 2, y - sag - hh, z], [x + w / 2, y - sag - hh, z], [x + w / 2, y - sag, z], [x - w / 2, y - sag, z], 1, 4, { c: 0xffffff, layer: r.pick(layers), uv: [r.range(0, 1), 0, r.range(0, 1) + 0.5, hh / 2] }, (u, v) => (1 - v) * 0.7);
  }
}

/** Osilgan gilam yoki so'zana */
export function hanging(b, x, y, z, w, h, layer = L.CARPET, ry = 0) {
  b.push(x, y, z, ry);
  b.box(0, h, 0, w + 0.3, 0.07, 0.07, { c: C.woodD });
  b.sheet([-w / 2, 0, 0.02], [w / 2, 0, 0.02], [w / 2, h, 0.02], [-w / 2, h, 0.02], 2, 3, { c: 0xffffff, layer, uv: [0, 0, w / 2.2, h / 2.2] }, (u, v) => (1 - v) * 0.35);
  b.pop();
}

/** Devordagi Rishton laganlari */
export function plates(b, x, y, z, cols = 3, rows = 2, q = 0.42) {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const px = x + (i - (cols - 1) / 2) * q * 2.3, py = y + j * q * 2.3;
    b.at(px, py, z + 0.03, 0, () => { b.disc(0, 0, 0, q, 14, { c: 0xffffff, layer: L.CERAMIC, gloss: 0.7 }); b.lathe(0, -0.03, 0, [[q * 1.02, 0], [q * 1.02, 0.03]], 14, { c: 0x0f4f8a }); }, 1, Math.PI / 2);
  }
}

/** Devordagi cholg'ular: dutor va doira */
export function instruments(b, x, y, z) {
  b.push(x, y, z + 0.06);
  b.ball(0, 0, 0, 0.2, 0.28, 0.08, { seg: 8, rows: 5, c: 0xb9783a, top: 0xd89a52, gloss: 0.4 });
  b.box(0, 0.25, 0, 0.05, 1.05, 0.04, { c: 0x6b3f1f });
  b.at(0.65, 0.2, 0, 0, () => { b.cyl(0, 0, 0, 0.32, 0.32, 0.06, 14, { c: 0xe8d6b0, top: 0xf0e2c4 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.ball(Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 0.035, 0.035, 0.035, { seg: 4, rows: 3, c: C.gold }); } }, 1, Math.PI / 2);
  b.pop();
}

// ---------- Bozor ----------

const AWN = [[0xd8232a, 0xffffff], [0x1f9fd6, 0xffffff], [0x23a455, 0xfff3d6], [0xf6c02c, 0xd8232a], [0x7b3fa8, 0xffe9b8], [0xe8862a, 0xffffff]];

/** Rasta: kind — fruit, melons, bread, spice, ceramic, textile, carpet, knives, hats, flowers */
export function stall(b, r, kind = 'fruit', w = 3.6) {
  const [c1, c2] = r.pick(AWN), d = 2, h = 2.5;
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [0.1, -d + 0.2]) b.box(x, 0, z, 0.09, z > 0 ? h : h + 0.4, 0.09, { c: C.woodD });
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 - 0.1 + (w + 0.2) * i / n, x1 = -w / 2 - 0.1 + (w + 0.2) * (i + 1) / n;
    b.sheet([x1, h, 0.45], [x0, h, 0.45], [x0, h + 0.42, -d + 0.2], [x1, h + 0.42, -d + 0.2], 1, 1, { c: i % 2 ? c1 : c2, two: true }, (u, v) => (1 - v) * 0.15);
    b.quad([x0, h, 0.45], [x1, h, 0.45], [x1, h - 0.28, 0.5], [x0, h - 0.28, 0.5], { c: i % 2 ? c1 : c2, two: true });
  }
  b.box(0, 0, -0.6, w - 0.3, 0.85, 1.1, { c: C.wood, top: C.woodL, layer: L.WOOD, tile: 1, skip: 'b' });
  const top = 0.85, g = (fn) => { for (let x = -w / 2 + 0.45; x < w / 2 - 0.3; x += 0.62) fn(x); };
  if (kind === 'fruit') g((x) => { const col = r.pick([0xd8232a, 0xf28c28, 0xf6c02c, 0x6aa84f, 0x8e2a6a]); for (let k = 0; k < 6; k++) b.ball(x + (k % 3 - 1) * 0.15, top + 0.09 + Math.floor(k / 3) * 0.13, -0.6 + (k % 2) * 0.12, 0.09, 0.09, 0.09, { seg: 6, rows: 4, c: shade(col, 0.2), top: col, gloss: 0.4 }); });
  else if (kind === 'melons') g((x) => { b.ball(x, top + 0.18, -0.55, 0.28, 0.2, 0.18, { seg: 8, rows: 5, c: r.chance(0.5) ? 0xd9b84a : 0x3f7a2a, top: r.chance(0.5) ? 0xf0d878 : 0x6aa84a, stripe: r.chance(0.4) ? [10, 0x2a5a1f] : null }); });
  else if (kind === 'bread') g((x) => { b.cyl(x, top, -0.6, 0.24, 0.24, 0.07, 10, { c: 0xb8742e, top: 0xe0a65a }); b.disc(x, top + 0.075, -0.6, 0.12, 8, { c: 0xf2d28e }); });
  else if (kind === 'spice') g((x) => { const col = r.pick([0xc0392b, 0xe67e22, 0xf1c40f, 0x8d6e63, 0x27ae60]); b.cyl(x, top, -0.6, 0.22, 0.2, 0.3, 8, { c: 0xd9c9a8, cap: false }); b.lathe(x, top + 0.3, -0.6, [[0.2, 0, col], [0.02, 0.2, col]], 8, { c: col }); });
  else if (kind === 'ceramic') { g((x) => b.lathe(x, top, -0.6, [[0.08, 0], [0.18, 0.12], [0.2, 0.24], [0.08, 0.38], [0.1, 0.44]], 8, { c: r.pick([0x1aa5b0, 0x0f4f8a, 0xb9683a]), gloss: 0.6 })); plates(b, 0, 1.25, -d + 0.25, 3, 1, 0.3); }
  else if (kind === 'textile') { g((x) => b.box(x, top, -0.6, 0.5, 0.18, 0.6, { c: 0xffffff, layer: r.pick([L.ADRAS, L.IKAT, L.SUZANI, L.STRIPES]), tile: 0.6, layerAll: true })); hanging(b, 0, 0.9, -d + 0.25, w - 0.6, 1.5, r.pick([L.SUZANI, L.ADRAS, L.ZARDOZI])); }
  else if (kind === 'carpet') { for (let i = 0; i < 3; i++) b.box(0, top + i * 0.06, -0.6, w - 0.5, 0.06, 1.0, { c: 0xffffff, topLayer: L.CARPET, tile: 1.1 }); hanging(b, 0, 0.6, -d + 0.25, w - 0.5, 1.9, L.CARPET); }
  else if (kind === 'knives') { g((x) => { b.box(x, top + 0.01, -0.6, 0.06, 0.02, 0.3, { c: 0xdfe6ea, gloss: 0.9, metal: 1 }); b.box(x, top + 0.01, -0.38, 0.07, 0.04, 0.16, { c: r.pick([0x5a2a1a, 0xe8d6b0, 0x1a1a1a]) }); }); hanging(b, 0, 1.0, -d + 0.25, w - 0.8, 1.2, L.CARVE); }
  else if (kind === 'hats') g((x) => { b.lathe(x, top, -0.6, [[0.16, 0, 0x15151c], [0.16, 0.08], [0.13, 0.13], [0.02, 0.16]], 8, { c: 0x15151c }); b.ball(x, top + 0.07, -0.44, 0.03, 0.04, 0.01, { seg: 4, rows: 3, c: 0xf7f3e6 }); });
  else if (kind === 'flowers') g((x) => { b.cyl(x, top, -0.6, 0.15, 0.12, 0.25, 6, { c: 0x7a5a3a }); bush(b, x, top + 0.2, -0.6, 0.25, r, 0xc2185b, r.pick([0xff4f7b, 0xffd23f, 0xffffff, 0xff8a1f])); });
  // sotuvchi peshtaxta ortida, xaridorga (yo'l tomonga) qarab turadi (tasodifiy son olinmaydi — manzara o'zgarmasin)
  b.npc((((kind.length * 0.618) % 1) - 0.5) * w * 0.44, -1.45, { act: 'vend', goods: kind, ry: Math.PI });
}

/** So'ri: gilam to'shalgan supacha, xontaxta va choynak. o.chef — yonida qozonda osh damlayotgan oshpaz */
export function tapchan(b, x, z, ry = 0, o = {}) {
  b.push(x, 0, z, ry);
  // so'rining old chetida oyog'ini osiltirib o'tirganlar (ko'pincha oqsoqollar)
  b.npc(-0.62, 0.7, { y: 0.58, act: 'sit', ry: Math.PI }); b.npc(0.6, 0.7, { y: 0.58, act: 'sit', ry: Math.PI, spare: true });
  if (o.chef) { kazan(b, 2.05, 0.15); b.npc(2.05, 0.15 + 0.46, { act: 'chef' }); }
  b.box(0, 0.4, 0, 2.6, 0.12, 1.9, { c: C.woodL, skip: '' });
  b.box(0, 0.52, 0, 2.4, 0.06, 1.7, { c: 0xffffff, topLayer: L.CARPET, tile: 2.4 });
  for (const xx of [-1.2, 1.2]) for (const zz of [-0.85, 0.85]) b.box(xx, 0, zz, 0.1, zz < 0 ? 1.05 : 0.4, 0.1, { c: C.wood });
  b.box(0, 0.8, -0.88, 2.5, 0.1, 0.06, { c: C.wood, skip: '' }); for (const xx of [-1.25, 1.25]) b.box(xx, 0.52, 0, 0.06, 0.38, 1.8, { c: C.wood, skip: '' });
  b.box(0, 0.58, 0.05, 0.95, 0.24, 0.65, { c: C.wood, layer: L.CARVE, tile: 0.5 });
  b.ball(0.15, 0.9, 0.05, 0.11, 0.1, 0.11, { seg: 8, rows: 4, c: 0x1f5fb0, top: 0xffffff, gloss: 0.6 });
  for (const xx of [-0.2, -0.05]) b.lathe(xx, 0.82, 0.2, [[0.035, 0], [0.05, 0.06]], 6, { c: 0x1f5fb0 });
  b.pop();
}

/** O'choq ustidagi qozon: ichida osh (oshpaz kapgir bilan aralashtiradi) */
export function kazan(b, x, z) {
  b.box(x, 0, z, 0.86, 0.42, 0.86, { c: 0xb98f68, layer: L.ADOBE, tile: 0.9, skip: 'b' });
  b.box(x, 0.06, z + 0.43, 0.3, 0.2, 0.02, { c: 0x2a1a10, skip: '' });
  b.lathe(x, 0.42, z, [[0.12, 0, 0x1c1c1e], [0.3, 0.08], [0.4, 0.22], [0.42, 0.3, 0x2c2c30]], 12, { c: 0x1c1c1e, gloss: 0.5, metal: 0.6 });
  b.disc(x, 0.66, z, 0.38, 12, { c: 0xe0a040, top: 0xf2c060 });
  for (let i = 0; i < 7; i++) { const a = i * 2.4; b.ball(x + Math.sin(a) * 0.2, 0.67, z + Math.cos(a) * 0.2, 0.05, 0.03, 0.05, { seg: 5, rows: 3, c: i % 2 ? 0xc9622a : 0xf6e2b0 }); }
}

/**
 * Qurilish: g'ishtdan terilayotgan devor, g'isht taxlami, qum uyumi. Bitta quruvchi devorga mix qoqadi,
 * ikkinchisi quti ko'tarib yo'l bo'ylab yuradi. Mahalliy +z — yo'l tomoni.
 */
export function site(b) {
  const r = makeRng(41), brick = 0xb5583a, mortar = 0xd8c8b0;     // o'z tasodif manbai: bo'lakdagi boshqa narsalar o'zgarmaydi
  for (let k = 0; k < 7; k++) {
    const y = k * 0.16, n = 7 - (k > 3 ? k - 3 : 0), off = k % 2 ? 0.2 : 0;
    for (let i = 0; i < n; i++) b.box(-1.6 + off + i * 0.42, y, -1.5, 0.4, 0.14, 0.26, { c: r.chance(0.2) ? 0xa44c30 : brick, top: mortar });
  }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) b.box(2.2 + (i - 1) * 0.42, k * 0.16, -0.6, 0.4, 0.14, 0.9, { c: brick, top: mortar });
  b.box(2.2, 0, -0.6, 1.4, 0.06, 1.1, { c: 0x8a6a48 });
  b.ball(-2.6, 0, -0.4, 0.7, 0.42, 0.6, { seg: 8, rows: 4, c: 0xd9b67a, top: 0xe8cc94 });
  b.cyl(-1.9, 0, 0.2, 0.18, 0.15, 0.32, 8, { c: 0x7a7f86, cap: false });
  b.npc(-0.4, -1.0, { act: 'build', ry: 0 });
  b.npc(-2.4, 0.45, { act: 'carry', walkTo: [2.4, 0.45] });
}

export function samovar(b, x, y, z) {
  b.lathe(x, y, z, [[0.14, 0], [0.1, 0.06], [0.18, 0.12], [0.2, 0.36], [0.14, 0.48], [0.06, 0.52], [0.06, 0.62]], 10, { c: 0xc9902e, gloss: 0.9, metal: 0.9 });
}

/** Tandir: loydan gumbazsimon non yopish o'chog'i */
export function tandir(b, x, z) {
  b.box(x, 0, z, 1.5, 0.7, 1.5, { c: 0xc8a57a, layer: L.ADOBE, tile: 1.4, skip: 'b' });
  b.lathe(x, 0.7, z, [[0.7, 0, 0xc49a6a], [0.66, 0.4], [0.45, 0.75], [0.26, 0.9, 0x8a6a48]], 10, { c: 0xc49a6a, layer: L.ADOBE, repU: 3, repV: 1 });
  b.disc(x, 1.58, z, 0.26, 10, { c: 0x2a1a10 });
}

// ---------- Transport ----------

/** Arava: katta g'ildirakli ikki g'ildirakli arava (Xorazm) */
export function arava(b, x, z, ry = 0, load = 'hay') {
  b.push(x, 0, z, ry);
  for (const s of [-1, 1]) {
    b.at(s * 1.05, 1.0, 0, 0, () => { b.lathe(0, -0.05, 0, [[0.98, 0], [0.98, 0.1]], 14, { c: 0x6b4a2a }); b.cyl(0, -0.07, 0, 0.14, 0.14, 0.14, 8, { c: 0x4a3420 }); for (let i = 0; i < 6; i++) b.box(0, 0, 0, 0.06, 0.05, 1.9, { c: 0x6b4a2a, skip: '' }); }, 1, 0, Math.PI / 2);
  }
  b.box(0, 1.0, 0, 2.0, 0.12, 2.2, { c: C.woodL, layer: L.WOOD, tile: 1, skip: '' });
  for (const s of [-1, 1]) b.box(s * 0.3, 0.9, 1.9, 0.08, 0.08, 2.2, { c: C.wood });
  if (load === 'hay') b.ball(0, 1.45, 0, 1.0, 0.55, 1.1, { seg: 8, rows: 5, c: 0xc9a85a, top: 0xe8cf8a, warp: (a, bb, c) => 1 + 0.1 * Math.sin(a * 9 + c * 7) });
  else if (load === 'melons') for (let i = 0; i < 7; i++) b.ball(((i % 3) - 1) * 0.55, 1.35 + Math.floor(i / 3) * 0.3, (i % 2) * 0.5 - 0.25, 0.32, 0.24, 0.24, { seg: 7, rows: 5, c: 0xd9b84a, top: 0xf0d878 });
  b.pop();
}

/** Damas: oppoq kichik mikroavtobus (O'zbekiston ko'chalarining ramzi) */
export function damas(b, x, z, ry = 0, c = 0xf4f4f2) {
  b.push(x, 0, z, ry);
  b.box(0, 0.32, 0, 1.4, 1.5, 3.4, { c, top: mixHex(c, 0xffffff, 0.3), skip: 'b', gloss: 0.6 });
  b.box(0, 0.32, 1.72, 1.36, 0.55, 0.06, { c: shade(c, 0.1), skip: 'b', gloss: 0.6 });
  b.box(0, 1.0, 1.66, 1.3, 0.72, 0.1, { c: 0x2a3a48, skip: 'bk', gloss: 0.9 });
  for (const s of [-1, 1]) { b.box(s * 0.71, 1.0, 0.2, 0.04, 0.6, 2.4, { c: 0x2a3a48, skip: '', gloss: 0.9 }); for (const zz of [-1.1, 1.1]) b.at(s * 0.65, 0.32, zz, 0, () => b.cyl(0, -0.1, 0, 0.3, 0.3, 0.2, 10, { c: 0x1a1a1a, top: 0x9a9a9a }), 1, 0, Math.PI / 2); }
  for (const s of [-1, 1]) b.box(s * 0.5, 0.55, 1.75, 0.22, 0.12, 0.04, { c: 0xfff4c8, glow: 0.8, skip: 'b' });
  b.pop();
}

export function tractor(b, x, z, ry = 0, c = 0x2f7f3a) {
  b.push(x, 0, z, ry);
  b.box(0, 0.6, 0.6, 1.0, 0.8, 1.8, { c, gloss: 0.5, skip: 'b' });
  b.box(0, 0.6, -0.55, 1.4, 1.8, 1.2, { c: shade(c, 0.1), skip: 'b' }); b.box(0, 1.55, -0.55, 1.3, 0.75, 1.1, { c: 0x22303a, skip: 'b', gloss: 0.9 });
  b.box(0, 2.4, -0.55, 1.5, 0.08, 1.3, { c, skip: '' });
  for (const s of [-1, 1]) { b.at(s * 0.85, 0.85, -0.6, 0, () => b.cyl(0, -0.2, 0, 0.85, 0.85, 0.4, 12, { c: 0x1a1a1a, top: 0xd8b030 }), 1, 0, Math.PI / 2); b.at(s * 0.6, 0.45, 1.1, 0, () => b.cyl(0, -0.12, 0, 0.45, 0.45, 0.24, 10, { c: 0x1a1a1a, top: 0xd8b030 }), 1, 0, Math.PI / 2); }
  b.cyl(0.3, 1.4, 1.1, 0.06, 0.06, 0.9, 5, { c: 0x333333 });
  b.pop();
}

export function boat(b, x, z, ry = 0, c = 0x2f6fb5) {
  b.push(x, 0, z, ry);
  b.extrude([[-0.7, 0.35, c], [-0.45, 0, shade(c, 0.3)], [0.45, 0, shade(c, 0.3)], [0.7, 0.35, c]], -1.8, 1.8, { closed: false, seg: 1.2 });
  b.box(0, 0.1, 0, 1.2, 0.05, 3.2, { c: C.woodL, skip: '' });
  b.pop();
}

// ---------- Hayvonlar ----------

function legs(b, pts, h, r, c) { for (const [x, z] of pts) b.cyl(x, 0, z, r, r * 0.8, h, 5, { c, cap: false }); }

export function camel(b, x, z, ry = 0, sit = false) {
  const c = 0xc9a26a, d = shade(c, 0.25);
  b.push(x, sit ? -1.1 : 0, z, ry);
  if (!sit) legs(b, [[-0.3, 0.75], [0.3, 0.75], [-0.3, -0.75], [0.3, -0.75]], 1.35, 0.1, d);
  b.ball(0, 1.6, 0, 0.55, 0.5, 1.05, { seg: 9, rows: 6, c: d, top: c });
  b.ball(0, 2.15, 0.25, 0.38, 0.42, 0.42, { seg: 8, rows: 5, c, top: mixHex(c, 0xffffff, 0.1) });
  b.tube([[0, 1.75, 0.9], [0, 2.3, 1.35], [0, 2.55, 1.45]], [0.18, 0.14, 0.13], 6, { c });
  b.ball(0, 2.6, 1.6, 0.16, 0.15, 0.3, { seg: 7, rows: 4, c });
  b.box(0, 1.95, 0.25, 0.9, 0.06, 0.8, { c: 0xffffff, layer: L.CARPET, tile: 0.8, layerAll: true, skip: '' });
  b.pop();
}

export function donkey(b, x, z, ry = 0) {
  const c = 0x8a8278;
  b.push(x, 0, z, ry);
  legs(b, [[-0.16, 0.42], [0.16, 0.42], [-0.16, -0.42], [0.16, -0.42]], 0.75, 0.06, shade(c, 0.3));
  b.ball(0, 0.95, 0, 0.3, 0.3, 0.6, { seg: 8, rows: 5, c: shade(c, 0.15), top: c });
  b.tube([[0, 1.0, 0.5], [0, 1.35, 0.75]], 0.14, 5, { c });
  b.ball(0, 1.4, 0.92, 0.13, 0.14, 0.28, { seg: 7, rows: 4, c, top: mixHex(c, 0xffffff, 0.2) });
  for (const s of [-1, 1]) b.ball(s * 0.08, 1.65, 0.78, 0.04, 0.17, 0.04, { seg: 4, rows: 3, c });
  b.pop();
}

export function sheep(b, x, z, ry = 0, c = 0xf0ebe0) {
  b.push(x, 0, z, ry);
  legs(b, [[-0.12, 0.25], [0.12, 0.25], [-0.12, -0.25], [0.12, -0.25]], 0.45, 0.04, 0x3a3430);
  b.ball(0, 0.65, 0, 0.32, 0.27, 0.45, { seg: 8, rows: 5, c: shade(c, 0.1), top: c, warp: (a, bb, cc) => 1 + 0.07 * Math.sin(a * 11 + cc * 9) });
  b.ball(0, 0.72, 0.46, 0.12, 0.13, 0.17, { seg: 6, rows: 4, c: 0x3a3430 });
  b.pop();
}

export function horse(b, x, z, ry = 0, c = 0x7a4a2a) {
  b.push(x, 0, z, ry);
  legs(b, [[-0.2, 0.6], [0.2, 0.6], [-0.2, -0.6], [0.2, -0.6]], 1.05, 0.07, shade(c, 0.3));
  b.ball(0, 1.35, 0, 0.36, 0.38, 0.85, { seg: 9, rows: 6, c: shade(c, 0.15), top: c });
  b.tube([[0, 1.5, 0.7], [0, 2.0, 1.05]], [0.2, 0.15], 6, { c });
  b.ball(0, 2.05, 1.25, 0.14, 0.16, 0.36, { seg: 7, rows: 4, c });
  b.box(0, 1.75, 0.82, 0.06, 0.45, 0.5, { c: 0x1a1410, skip: '' });
  b.pop();
}

// ---------- Qishloq va dala ----------

export function haystack(b, x, z, s = 1) { b.lathe(x, 0, z, [[1.5 * s, 0, 0xb8964a], [1.45 * s, 0.9 * s], [1.0 * s, 1.9 * s], [0.2 * s, 2.5 * s, 0xe8cf8a]], 10, { c: 0xd2b46a }); }
export function bale(b, x, z, ry = 0, cotton = false) { b.at(x, 0, z, ry, () => cotton ? b.box(0, 0, 0, 1.6, 1.2, 2.4, { c: 0xf6f4ee, top: 0xffffff, skip: 'b', layer: L.PLASTER, tile: 1 }) : b.at(0, 0.6, 0, 0, () => b.cyl(0, -0.6, 0, 0.6, 0.6, 1.2, 10, { c: 0xc9a85a, top: 0xe0c47a }), 1, 0, Math.PI / 2)); }
export function beehive(b, x, z) { b.box(x, 0, z, 0.6, 0.18, 0.5, { c: C.woodD }); b.box(x, 0.18, z, 0.55, 0.5, 0.45, { c: 0xf2d06a, top: 0xffffff, skip: 'b' }); b.box(x, 0.68, z, 0.65, 0.06, 0.55, { c: 0x6f7a80, skip: '' }); }
export function waterTower(b, x, z) { for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + dx, 0, z + dz, 0.15, 9, 0.15, { c: 0x8a8f94 }); b.cyl(x, 9, z, 1.6, 1.6, 2.4, 10, { c: 0xb9c2c8, top: 0x9aa3a8, gloss: 0.5, metal: 0.5 }); }
export function sluice(b, x, z, w = 4) { for (const s of [-1, 1]) b.box(x + s * w / 2, -1.4, z, 0.5, 3.2, 1.2, { c: 0xb8b4aa, skip: 'b' }); b.box(x, 0.9, z, w + 0.5, 0.4, 1.2, { c: 0xa8a49a, skip: 'b' }); b.box(x, -1.2, z, w - 0.5, 1.9, 0.12, { c: 0x5a6a72, gloss: 0.5, metal: 0.6 }); }
export function potFlowers(b, x, y, z, r) { b.lathe(x, y, z, [[0.18, 0], [0.26, 0.4], [0.28, 0.45]], 8, { c: 0xb9683a }); bush(b, x, y + 0.35, z, 0.3, r, 0x2f6a2a, r.pick([0xff4f7b, 0xffd23f, 0xffffff, 0xd81b60])); }
export function pylon(b, x, z) { b.box(x, 0, z, 0.25, 9, 0.25, { c: 0x9a9a96 }); b.box(x, 8.4, z, 2.4, 0.14, 0.14, { c: 0x6a6a66 }); }

/** Temir yo'l bo'yidagi yog'och ustunlar va simlar (dala, cho'l, tog' yo'llari). Har bo'lakda t = 0 va 20 da ustun */
export function poles(b, s, x, y = 0) {
  for (const t of [0, 20]) {
    b.cyl(s * x, y, -t, 0.12, 0.09, 7.4, 5, { c: 0x6a5642, cap: false });
    b.box(s * x, y + 6.9, -t, 1.5, 0.1, 0.1, { c: 0x5a4834 });
    for (const dx of [-0.6, 0.6]) b.cyl(s * x + dx, y + 7.0, -t, 0.04, 0.04, 0.12, 4, { c: 0xdfe6e0, gloss: 0.6 });
  }
  for (const dx of [-0.6, 0.6]) for (const [t0, t1] of [[0, 20], [20, 40]]) b.tube([[s * x + dx, y + 7.08, -t0], [s * x + dx, y + 6.6, -(t0 + t1) / 2], [s * x + dx, y + 7.08, -t1]], 0.012, 3, { c: 0x2a2a2a });
}
