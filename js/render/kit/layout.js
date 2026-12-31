import { CHUNK } from '../../config.js';
import { mixHex } from '../builder.js';
import { L, sign } from '../textures.js';
import * as F from './forms.js';
import * as N from './nature.js';
import * as T from './things.js';

// Bo'lakni yig'ish: yo'lak, binolar qatori, daraxtlar, odamlar, yo'l ustidagi bezaklar, tunnel, ko'prik, darvoza.
// K — viloyat sozlamalari (ranglar, qatlamlar, daraxtlar, chiroq uslubi...).

export const HALF = 4.82;                 // bordyur markazi
const TAU = Math.PI * 2;

/** Yon tomonga: s = -1 chap, 1 o'ng; d — yo'l markazidan; t — bo'lak boshidan (0..40). Ichida old tomon yo'lga qaraydi */
export function side(b, s, d, t, fn) { b.push(s * d, 0, -t, s < 0 ? Math.PI / 2 : -Math.PI / 2); fn(b); b.pop(); }
export function strip(b, x, y, w, h, o) { b.box(x, y, -CHUNK / 2, w, h, CHUNK, { seg: 8, ...o }); }
export function ground(b, x0, x1, y, layer, c, tile = 4, o = {}) {
  const seg = 8, d = CHUNK / seg;
  for (let i = 0; i < seg; i++) b.quad([x0, y, -i * d], [x1, y, -i * d], [x1, y, -(i + 1) * d], [x0, y, -(i + 1) * d], { c, top: o.top ?? c, layer, uv: [x0 / tile, i * d / tile, x1 / tile, (i + 1) * d / tile] });
}

/** Ko'cha asosi: bordyur, yo'lak (chetiga yaqin qismi biroz to'qroq — soyadek), uzoq yer. o: { walk, aryk, far } */
export function base(b, K, o = {}) {
  const walk = o.walk ?? K.walk ?? 4.2, y = 0.32;
  for (const s of [-1, 1]) {
    strip(b, s * HALF, -0.2, 0.34, 0.52, { c: K.curb ?? 0xc9b894, top: K.curbTop ?? 0xefe2c6, skip: s < 0 ? 'blfk' : 'brfk' });
    const a = 5, m = 5 + walk * 0.78, e = 5 + walk;
    ground(b, s < 0 ? -m : a, s < 0 ? -a : m, y, K.walkL ?? L.PAVE, K.walkC ?? 0xecd9b8, K.walkT ?? 3.2);
    ground(b, s < 0 ? -e : m, s < 0 ? -m : e, y, K.walkL ?? L.PAVE, mixHex(K.walkC ?? 0xecd9b8, 0x000000, 0.14), K.walkT ?? 3.2);
    if (o.aryk) aryk(b, s, e + 0.35, K);
    const f0 = e + (o.aryk ? 1.1 : 0);
    if (o.far !== false) ground(b, s < 0 ? -90 : f0, s < 0 ? -f0 : 90, y - 0.02, K.farL ?? L.PLASTER, K.farC ?? 0xe0c99c, K.farT ?? 12);
  }
}

/** Ariq: yo'lak bo'yidagi suv kanali (Farg'ona vodiysi, mahallalar) */
export function aryk(b, s, x, K) {
  const w = 0.75, y = 0.32;
  b.box(s * (x - w / 2 - 0.1), -0.5, -CHUNK / 2, 0.2, 0.82, CHUNK, { c: 0xb8b2a6, top: 0xd8d2c6, seg: 8, skip: 'bfk' });
  b.box(s * (x + w / 2 + 0.1), -0.5, -CHUNK / 2, 0.2, 0.82, CHUNK, { c: 0xb8b2a6, top: 0xd8d2c6, seg: 8, skip: 'bfk' });
  N.water(b, s < 0 ? -x - w / 2 : x - w / 2, s < 0 ? -x + w / 2 : x + w / 2, y - 0.38, { c: K.water ?? 0x6aa8b8 });
  ground(b, s < 0 ? -x - w / 2 : x - w / 2, s < 0 ? -x + w / 2 : x + w / 2, y - 0.5, L.STONE, 0x6a6458, 2);
}

/** Ochiq joy (dala, cho'l, tog' etagi): bordyursiz qiya shag'al yon bag'ir, keyin yer */
export function open(b, K, o = {}) {
  for (const s of [-1, 1]) {
    const x0 = 4.66, x1 = 7.2, y1 = o.y ?? -0.45;
    b.extrude(s < 0 ? [[-x1, y1, K.shoulder ?? 0xa89a84], [-x0, -0.2, K.shoulder ?? 0xa89a84]] : [[x0, -0.2, K.shoulder ?? 0xa89a84], [x1, y1, K.shoulder ?? 0xa89a84]], -CHUNK, 0, { closed: false, seg: 8, layer: L.GRAVEL, tile: 1.6 });
    if (o.far !== false) ground(b, s < 0 ? -90 : x1, s < 0 ? -x1 : 90, y1, K.farL ?? L.GRASS, K.farC ?? 0x8fae5a, K.farT ?? 6);
    if (o.path) ground(b, s < 0 ? -x1 - 1.6 : x1, s < 0 ? -x1 : x1 + 1.6, y1 + 0.02, L.SAND, 0xd8c8a8, 3);
  }
}

/** Bino qatori: make(r) → kenglik, build(b, r, w) — binoni yasaydi */
export function row(b, r, s, from, to, dist, width, build) {
  let t = from;
  while (t < to - 3) { const w = Math.min(to - t, width(r)); side(b, s, dist + r.range(0, 0.5), t + w / 2, () => build(b, r, w - 0.25)); t += w; }
}

/** Daraxtlar va chiroqlar qatori */
export function trees(b, r, list, s, from, to, x, step, jitter = 0.4) {
  for (let t = from; t < to; t += step) { const fn = r.pick(list); fn(b, s * (x + r.range(-jitter, jitter)), -t, r); }
}
export function lamps(b, style, s, from, to, x, step, y = 0.32) { for (let t = from; t < to; t += step) T.lamp(b, s * x, -t, style, y); }

/**
 * Odamlar: s tomonda from..to oralig'ida n kishi. Bir qismi yo'lak bo'ylab yuradi,
 * qolganlari turib gaplashadi yoki yonidan o'tayotgan yuguruvchiga qo'l siltaydi.
 */
export function people(b, r, s, from, to, n, o = {}) {
  const x0 = o.x0 ?? 5.6, x1 = o.x1 ?? 8.3, y = o.y ?? 0.32;
  for (let i = 0; i < n; i++) {
    const z = -r.range(from, to), x = s * r.range(x0, x1);
    if (r.chance(o.walk ?? 0.5)) { const len = r.range(5, 12) * (r.chance(0.5) ? 1 : -1); b.npc(x, z, { y, mode: 1, walk: [z, Math.max(-CHUNK + 1, Math.min(-1, z - len))] }); }
    else b.npc(x, z, { y, mode: r.chance(0.3) ? 3 : 0, ry: (s < 0 ? -Math.PI / 2 : Math.PI / 2) + r.range(-0.9, 0.9), greet: r.chance(o.greet ?? 0.4) });
  }
}
/** Bir guruh suhbatlashayotgan odamlar (bir-biriga qarab): buvilar, yoshlar, oqsoqollar yoki o'ynayotgan bolalar */
export function group(b, r, x, z, n = 3, y = 0.32) {
  // guruh raqami joyidan olinadi (tasodifiy sonlar avvalgidek ishlatiladi — manzara o'zgarmaydi)
  const id = Math.round(Math.abs(x * 73.1 + z * 19.7 + n * 3.3) * 10);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + r.range(-0.3, 0.3); r.chance(0.5); b.npc(x + Math.sin(a) * 0.7, z + Math.cos(a) * 0.7, { y, act: 'chat', group: id, idx: i, ry: a + Math.PI }); }
}

// ---------- Yo'l ustidagi bezaklar (balandligi ≥ 10,4 m: jetpak va poyezd tomiga xalal bermaydi) ----------

export function overhead(b, r, kind, z, o = {}) {
  const y = o.y ?? 11.2, half = o.half ?? 9;
  for (const s of [-1, 1]) if (o.poles !== false) b.box(s * half, 0.32, z, 0.16, y + 0.3, 0.16, { c: o.pole ?? 0x5a4a3a });
  if (kind === 'bunting') T.bunting(b, z, y, half, r, o.cols);
  else if (kind === 'lanterns') {
    b.tube([[-half, y, z], [0, y - 0.7, z], [half, y, z]], 0.02, 3, { c: 0x3a3028 });
    for (let i = 1; i < 10; i++) { const t = i / 10, x = -half + t * half * 2, yy = y - 0.7 * 4 * t * (1 - t) * 0.98; b.lathe(x, yy - 0.75, z, [[0.06, 0], [0.24, 0.16], [0.26, 0.42], [0.2, 0.6], [0.04, 0.7]], 7, { c: r.pick(o.cols ?? [0xff5a3c, 0xffc23a, 0x2fb5a8, 0xff7ab8]), glow: 0.85 }); }
  } else if (kind === 'garland') {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([-half + t * half * 2, y - 0.9 * 4 * t * (1 - t), z]); }
    for (const p of pts) N.bush(b, p[0], p[1] - 0.3, z, 0.42, r, 0x2f6a2a, r.pick([0xff4f7b, 0xffd23f, 0xffffff, 0xff8a1f, 0xd81b60]));
  } else if (kind === 'banner') {
    b.box(0, y, z, half * 2, 0.08, 0.08, { c: 0x3a3028 });
    for (let i = -2; i <= 2; i++) b.sheet([i * 2.6 - 0.9, y - 2.6, z], [i * 2.6 + 0.9, y - 2.6, z], [i * 2.6 + 0.9, y, z], [i * 2.6 - 0.9, y, z], 1, 3, { c: 0xffffff, layer: r.pick(o.layers ?? [L.ADRAS, L.SUZANI, L.IKAT]) , uv: [0, 0, 0.8, 1.2] }, (u, v) => (1 - v) * 0.5);
  } else if (kind === 'wires') {
    for (const dy of [0, 0.5]) b.tube([[-half, y - dy, z], [0, y - dy - 0.5, z], [half, y - dy, z]], 0.015, 3, { c: 0x2a2a2a });
  }
}

// ---------- Tunnel (o'yindagi "metro" zonalari) ----------

/** Gumbazsimon kesim: chap devor → shift → o'ng devor */
export function vault(w, y0, spring, apex, n = 12) {
  const p = [[-w, y0], [-w, spring]];
  for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); p.push([Math.cos(a) * w, spring + Math.sin(a) ** 0.82 * (apex - spring)]); }
  p.push([w, spring], [w, y0]);
  return p;
}

/**
 * part: 'in' — kirish (0..16 m tashqari, keyin tunnel), 'mid', 'hall' (bekat/bozor), 'out' — chiqish (0..22 tunnel, keyin tashqari)
 * K.tunnel: { style: 'gallery'|'toki'|'rock'|'pergola'|'flowers'|'truss', wall, ceil, trim, layer, ceilLayer, facade(b) }
 */
export function tunnel(b, r, K, part, outside) { const it = tunnelSteps(b, r, K, part, outside); while (!it.next().done); }

/** Tunnel qadamlab (har qadamdan keyin kadr chiziladi — o'yin qotmaydi); natija tunnel() bilan bir xil */
export function* tunnelSteps(b, r, K, part, outside) {
  const S = K.tunnel, st = S.style, t0 = part === 'in' ? 16 : 0, t1 = part === 'out' ? 22 : CHUNK;
  if (part === 'in') { outside(b, 0, 16); yield; facade(b, K, -16); yield; }
  if (part === 'out') { outside(b, 22, CHUNK); yield; facade(b, K, -22, true); yield; }
  const z0 = -t1, z1 = -t0, len = t1 - t0;
  if (st === 'pergola' || st === 'flowers') {
    for (const s of [-1, 1]) { ground(b, s < 0 ? -12 : 5, s < 0 ? -5 : 12, 0.32, L.SLABS, 0xd8cfc0, 2.4); strip(b, s * HALF, -0.2, 0.34, 0.52, { c: 0xb8b0a0, top: 0xe8e0d0, skip: 'bfk' }); }
    for (let t = t0 + 1.5, n = 0; t < t1; t += 3, n++) {
      if (n && n % 4 === 0) yield;
      const z = -t;
      for (const s of [-1, 1]) b.box(s * 5.5, 0.32, z, 0.18, 5.2, 0.18, { c: st === 'pergola' ? 0x6b4a2a : 0xe8e4dc });
      const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push([-Math.cos(a) * 5.5, 5.5 + Math.sin(a) * 3.6, z]); }
      b.tube(pts, 0.08, 4, { c: st === 'pergola' ? 0x6b4a2a : 0xf2f2ee });
      for (let i = 0; i <= 10; i += st === 'pergola' ? 1 : 1) {
        const [x, y] = pts[i];
        if (st === 'pergola') { b.ball(x, y + 0.1, z, 1.0, 0.65, 1.6, { seg: 7, rows: 4, c: 0x2f6a2a, top: 0x8cc152, layer: L.LEAVES, repU: 2, repV: 1.2, sway: 0.6, warp: N.warp(r) }); if (r.chance(0.4) && Math.abs(x) < 4) b.ball(x, y - 0.8, z, 0.14, 0.3, 0.14, { seg: 5, rows: 4, c: r.chance(0.5) ? 0x4a1f5a : 0xa8c050, gloss: 0.4 }); }
        else N.bush(b, x, y - 0.35, z, 0.55, r, 0x2f6a2a, r.pick([0xff4f7b, 0xffd23f, 0xffffff, 0xd81b60, 0xff8a1f, 0xb14dff]));
      }
    }
    for (const s of [-1, 1]) for (let t = t0 + 3; t < t1; t += 6) T.lamp(b, s * 6.4, -t, 'flower', 0.32);
    return;
  }
  if (st === 'truss') {
    N.water(b, -90, 90, -5.5, { c: K.water ?? 0x5f9fae }); yield;
    b.box(0, -1.4, z1 + (z0 - z1) / 2, 10.4, 1.2, len, { c: 0x6f7880, skip: 'b', seg: 8 });
    for (const s of [-1, 1]) {
      b.box(s * 5.6, -0.3, (z0 + z1) / 2, 0.4, 0.7, len, { c: 0x58626a, seg: 8, metal: 0.4 });
      b.box(s * 5.6, 9.0, (z0 + z1) / 2, 0.4, 0.5, len, { c: 0x58626a, seg: 8, metal: 0.4 });
      for (let t = t0; t <= t1; t += 5) {
        b.box(s * 5.6, 0, -t, 0.3, 9.2, 0.3, { c: 0x5a646c, metal: 0.4 });
        if (t + 5 <= t1) b.tube([[s * 5.6, 0.2, -t], [s * 5.6, 9.1, -t - 5]], 0.12, 4, { c: 0x5a646c });
      }
      for (let t = t0 + 2; t < t1; t += 8) T.lamp(b, s * 6.3, -t, 'modern', 0.32);
      b.box(s * 7.2, 0.32, (z0 + z1) / 2, 2.4, 0.1, len, { c: 0x8a8f94, seg: 8, skip: 'b' });
      b.box(s * 8.4, 0.32, (z0 + z1) / 2, 0.06, 1.1, len, { c: 0x3a4a52, seg: 8 });
    }
    for (let t = t0 + 2.5; t < t1; t += 5) b.box(0, 9.15, -t, 11.4, 0.28, 0.28, { c: 0x5a646c, metal: 0.4 });
    return;
  }
  // Yopiq tunnel: gallery (koshinli ravoq), toki (g'isht gumbazlar), rock (tog')
  const wall = S.wall ?? 0xe8dcc4, ceil = S.ceil ?? 0xf2e8d6;
  b.extrude(vault(6.3, -0.2, 4.6, 9.7), z0, z1, { closed: false, smooth: true, seg: 8, style: (i) => (i < 2 || i > 10 ? { c: wall, layer: S.layer ?? L.BRICK, tile: 3 } : { c: ceil, layer: S.ceilLayer ?? L.PLASTER, tile: st === 'rock' ? 4 : 3 }) });
  yield;
  for (const s of [-1, 1]) {
    strip(b, s * 5.5, -0.2, 1.4, 0.55, { c: 0x9a9184, top: S.floor ?? 0xd8cdb8, skip: 'bfk' });
  }
  for (let t = t0 + 2; t < t1; t += 4) {
    const z = -t;
    if (st === 'rock') {
      if (S.beams && t % 8 < 4) { for (const s of [-1, 1]) b.box(s * 5.7, 0.3, z, 0.36, 5.6, 0.36, { c: 0x6a4a2c, layer: L.WOOD, tile: 1 }); b.box(0, 5.9, z, 11.8, 0.4, 0.4, { c: 0x5a3e24, layer: L.WOOD, tile: 1 }); }
      else if (t % 8 < 4) b.extrude(vault(6.15, -0.2, 4.5, 9.45), z - 0.22, z + 0.22, { closed: false, smooth: true, c: S.rib ?? 0x6a6a68 });
    } else b.extrude(vault(6.1, -0.2, 4.5, 9.4), z - 0.3, z + 0.3, { closed: false, smooth: true, c: t % 8 === 2 ? (S.trim ?? F.C.turq) : (S.rib ?? 0xe5c98f), layer: t % 8 === 2 ? (S.trimLayer ?? 0) : 0, tile: 1.2, gloss: 0.3 });
  }
  yield;
  for (const s of [-1, 1]) for (let t = t0 + 4; t < t1; t += 8) {
    if (st === 'rock') { b.box(s * 6.0, 3.4, -t, 0.16, 0.36, 1.4, { c: 0xffe2b0, glow: 1, layerAll: true, skip: '' }); b.box(s * 6.08, 3.3, -t, 0.1, 0.56, 1.6, { c: 0x2a2a2a, skip: '' }); }
    else { T.lamp(b, s * 5.75, -t, 'brass', 0.35); if (S.panels) b.quad([s * 6.25, 1.0, -t + (s < 0 ? 1.6 : -1.6)], [s * 6.25, 1.0, -t - (s < 0 ? 1.6 : -1.6)], [s * 6.25, 3.8, -t - (s < 0 ? 1.6 : -1.6)], [s * 6.25, 3.8, -t + (s < 0 ? 1.6 : -1.6)], { c: 0xffffff, layer: S.panels, uv: [0, 0, 1.2, 1] }); }
  }
  if (part === 'hall' && st !== 'rock') {
    yield;
    // rastalar devorga taqalgan: sotuvchi peshtaxta yonida, yo'lga qarab turadi
    for (const s of [-1, 1]) for (let t = 4; t < CHUNK - 2; t += 6.5) side(b, s, 5.6, t, () => { b.push(0, 0.35, 0.6); T.stall(b, r, r.pick(S.goods ?? ['carpet', 'textile', 'ceramic']), 3.2); b.npc(2.05, -0.5, { act: 'vend', ry: Math.PI }); b.pop(); });
    for (let t = 6; t < CHUNK; t += 10) for (const s of [-1, 1]) b.box(s * 3.2, 9.3, -t, 1.6, 0.12, 1.6, { c: 0xfff4d8, glow: 0.9, layerAll: true, skip: '' });
  }
}

function facade(b, K, z, back) {
  b.push(0, 0, z, back ? Math.PI : 0);
  if (K.tunnel.facade) K.tunnel.facade(b);
  else {
    const st = K.tunnel.style;
    if (st === 'rock') {
      b.arch(0, -0.2, -0.7, 34, 16, 12.6, 9.9, 1.6, { c: 0xb9b2a5, layer: L.STONE, tile: 2.2, inner: 0x8a847a, n: 10, noBack: true, noTop: true });
      N.terrain(b, -40, -6, 6, (x) => 16 + (-x - 6) * 0.5, () => 0x8a8f72, { layer: L.ROCK, tile: 6, nz: 1 });
    } else F.portal(b, { open: true, w: 26, h: 15.5, d: 1.6, ow: 12.6, oh: 10, depth: 0.2, niche: K.facadeFrame ?? L.KUFIC, face: K.facadeFace ?? L.BRICK, frame: K.facadeFrame ?? L.KUFIC, back: L.BRICK, turrets: true, c: K.facadeC ?? F.C.brick, turretDome: K.dome ?? F.C.turq });
  }
  b.pop();
}

// ---------- Daryo ustidagi ko'prik ("bridge" zonasi) ----------

export function bridge(b, r, K, o = {}) {
  const wy = o.water ?? -4.2;
  N.water(b, -95, 95, wy, { c: K.water ?? 0x5fa3b4 });
  b.box(0, -1.6, -CHUNK / 2, 9.6, 1.4, CHUNK, { c: 0xb8b0a2, layer: L.STONE, tile: 2, seg: 8, skip: 'b' });
  for (const s of [-1, 1]) {
    b.box(s * 7.1, -1.2, -CHUNK / 2, 4.6, 1.52, CHUNK, { c: 0xc9c0b0, top: K.walkC ?? 0xe0d6c4, topLayer: K.walkL ?? L.SLABS, tile: 2.6, seg: 8, skip: 'b' });
    strip(b, s * HALF, -0.2, 0.34, 0.52, { c: 0xb8b0a0, top: 0xe8e0d0, skip: 'bfk' });
    const rail = K.rail ?? 'stone';
    if (rail === 'stone') { strip(b, s * 9.25, 0.32, 0.5, 1.0, { c: 0xd8cfbe, layer: L.STONE, tile: 1.4 }); strip(b, s * 9.25, 1.32, 0.7, 0.14, { c: 0xeae2d4 }); }
    else if (rail === 'tile') { strip(b, s * 9.25, 0.32, 0.45, 1.05, { c: 0xffffff, layer: L.GIRIH, tile: 1.05 }); strip(b, s * 9.25, 1.37, 0.6, 0.14, { c: F.C.cream }); }
    else { for (let t = 0.5; t < CHUNK; t += 1.2) b.box(s * 9.25, 0.32, -t, 0.06, 1.05, 0.06, { c: 0x3a4a52 }); strip(b, s * 9.25, 1.32, 0.12, 0.1, { c: 0x3a4a52, metal: 0.6, gloss: 0.6 }); }
    for (const t of [10, 30]) { b.box(s * 9.25, 0.32, -t, 0.9, 1.6, 0.9, { c: 0xe0d6c4, skip: 'b' }); T.lamp(b, s * 9.25, -t, K.lamp === 'tile' || K.lamp === 'brass' ? K.lamp : 'modern', 1.92); }
    for (const t of [5, 35]) b.box(s * 3.0, wy - 0.5, -t, 3.4, -wy - 1.0, 2.4, { c: 0xb0a898, layer: L.STONE, tile: 2.2, skip: 'b' });
    if (o.banks !== false) {
      const xb = o.bank ?? 40;
      N.terrain(b, s * xb, s * (xb + 40), 6, (x) => wy + 0.3 + Math.min(4.5, (Math.abs(x) - xb) * 0.5), () => K.bankC ?? 0x7a9a4a, { layer: L.GRASS, tile: 5, nz: 4 });
      N.reeds(b, s * (xb - 1), s * (xb + 3), -2, -38, 26, r, wy);
      if (K.bankTrees) for (let t = 4; t < CHUNK; t += 7) r.pick(K.bankTrees)(b, s * (xb + r.range(5, 14)), -t, r);
    }
  }
  if (o.boat !== false && r.chance(0.6)) T.boat(b, r.pick([-1, 1]) * r.range(14, 30), -r.range(8, 32), r.range(0, 3), r.pick([0x2f6fb5, 0xd8452a, 0x2a9d8f]));
}

// ---------- Viloyatga kirish darvozasi ----------

/**
 * Yo'l ustidan o'tuvchi darvoza: ikki ustun (x = ±7.2) va 11 m dan baland ko'ndalang qism.
 * o: { pylon(b, s) — ustunni yasaydi, top(b) — tepa qismi, name, c }
 */
export function gateFrame(b, o) {
  for (const s of [-1, 1]) { b.push(s * 7.4, 0.32, 0); o.pylon(b, s); b.pop(); }
  o.top(b);
  const y = o.signY ?? 12.4, z = o.signZ ?? 1.35;
  board(b, 'XUSH KELIBSIZ!', 0, y + 1.9, z, 6.6, 1.5);
  board(b, o.name, 0, y, z, 7.4, 1.8);
  board(b, o.name, 0, y, -z, 7.4, 1.8, true);
}

/** Yozuvli lavha (atlasdagi tayyor yozuvlar) */
export function board(b, text, x, y, z, w, h, back = false) {
  const g = sign(text);
  b.push(x, y, z, back ? Math.PI : 0);
  b.box(0, -h / 2 - 0.08, -0.06, w + 0.24, h + 0.16, 0.12, { c: 0x2b2f35, skip: 'b' });
  b.quad([-w / 2, -h / 2, 0.01], [w / 2, -h / 2, 0.01], [w / 2, h / 2, 0.01], [-w / 2, h / 2, 0.01], { c: 0xffffff, layer: g.layer, uv: g.uv, glow: 0.25 });
  b.pop();
}
