import { CHUNK } from '../../config.js';
import { L } from '../textures.js';
import * as P from '../props.js';
import { mixHex } from '../builder.js';

const { PAL } = P;

// Zal kesimi: chap devor → gumbazsimon shift → o'ng devor (ichkaridan ko'rinadi)
function vault(w, y0, spring, apex, n = 12) {
  const p = [[-w, y0], [-w, spring]];
  for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); p.push([Math.cos(a) * w, spring + Math.sin(a) ** 0.82 * (apex - spring)]); }
  p.push([w, spring], [w, y0]);
  return p;
}

function bed(b, c = 0x6d7178) {
  P.ground(b, -4.9, 4.9, -0.07, L.GRAVEL, c, 3);
  P.rails(b, { sc: 0x5c6067, st: 0x858a92 });
}

const THEMES = [
  { name: 'CHORSU', wall: 0xeadfc6, panel: L.STAR, col: 0xf3ead6, trim: PAL.turk, ceil: 0xffffff, capital: PAL.gold },
  { name: 'NAVOIY', wall: 0xd9e6f0, panel: L.MURAL, col: 0xdfe9f2, trim: PAL.cobalt, ceil: 0xe6f2fb, capital: 0xf2f2f2 },
  { name: "BO'STON", wall: 0xf2dfd4, panel: L.BAND, col: 0xf6e3da, trim: 0xb5533c, ceil: 0xfff3ea, capital: PAL.gold },
  { name: 'YOSHLIK', wall: 0xdcefe6, panel: L.IKAT, col: 0xe6f5ee, trim: 0x1e8e6a, ceil: 0xeefaf4, capital: 0xe5ad35 },
];

function station(b, r, T) {
  bed(b);
  for (const s of [-1, 1]) {
    // Platforma
    P.strip(b, s * 7.6, -0.1, 5.5, 1.15, { c: 0x9aa0a8, layerAll: false, top: 0xf1eee8, topLayer: L.MARBLE, topTile: 3, skip: 'bfk' });
    P.strip(b, s * 5.15, 1.05, 0.34, 0.02, { c: 0xffc928, skip: 'bfklr' });
    P.strip(b, s * 4.87, 0.86, 0.08, 0.2, { c: 0xffffff, skip: 'bfk', glow: 0.2 });
    // Ustunlar
    for (let t = 4; t < CHUNK; t += 8) {
      const x = s * 7.1;
      b.box(x, 1.05, -t, 1.25, 0.5, 1.25, { c: T.trim });
      b.lathe(x, 1.55, -t, [[0.48, 0], [0.42, 3.6]], 8, { c: T.col, layer: L.MARBLE, repU: 1, repV: 3 });
      b.lathe(x, 5.15, -t, [[0.42, 0], [0.55, 0.15], [0.5, 0.35], [0.95, 0.95], [1.05, 1.05]], 8, { c: T.capital });
      b.box(x, 6.2, -t, 2.3, 0.35, 2.3, { c: 0xffffff, skip: '' });
      b.box(x, 6.5, -t, 1.5, 3, 1.5, { c: mixHex(T.ceil, 0x889, 0.12), skip: 'bt' });
      // Devor koshini
      const z = -t - 4;
      b.quad([s * 10.32, 1.9, s < 0 ? z + 2.5 : z - 2.5], [s * 10.32, 1.9, s < 0 ? z - 2.5 : z + 2.5], [s * 10.32, 4.6, s < 0 ? z - 2.5 : z + 2.5], [s * 10.32, 4.6, s < 0 ? z + 2.5 : z - 2.5], { layer: T.panel, uv: [0, 0, 1.85, 1] });
      // Devor chiroqlari
      b.box(s * 10.2, 3, -t, 0.2, 1.5, 0.36, { c: 0xffe2a6, glow: 1, layerAll: true, skip: '' });
    }
    for (const t of [12, 28]) P.side(b, s, 6.0, t, () => { P.board(b, T.name, 0, 4.1, 0, 3.6, 0.95, { two: true }); b.box(-1.2, 5.1, -0.06, 0.05, 1.3, 0.05, { c: 0x8d979f }); b.box(1.2, 5.1, -0.06, 0.05, 1.3, 0.05, { c: 0x8d979f }); });
    P.side(b, s, 8.9, 8, () => P.bench(b, 0, 1.05, 0, 0, 2.6)); P.side(b, s, 8.9, 24, () => P.bench(b, 0, 1.05, 0, 0, 2.6));
    for (let i = 0; i < 4; i++) P.person(b, s * r.range(5.8, 9.2), 1.05, -r.range(1, 39), s < 0 ? Math.PI / 2 : -Math.PI / 2, r);
  }
  b.extrude(vault(10.4, 1.0, 5.4, 10.6), -CHUNK, 0, { closed: false, smooth: true, seg: 8, style: (i) => (i === 0 || i === 12 ? { c: T.wall, layer: L.MARBLE, tile: 4 } : { c: T.ceil, layer: L.CEIL, tile: 4.4 }) });
  for (let t = 8; t <= CHUNK; t += 8) {                       // Qovurg'a arklar va qandillar
    b.extrude(vault(10.15, 1.05, 5.3, 10.3), -t - 0.35, -t + 0.35, { closed: false, smooth: true, c: T.trim });
    for (const s of [-1, 1]) {
      const x = s * 3.4, z = -t + 4;
      b.cyl(x, 9.0, z, 0.03, 0.03, 1.2, 4, { c: PAL.gold, cap: false });
      b.lathe(x, 8.3, z, [[0.05, 0], [0.5, 0.2], [0.85, 0.5], [0.9, 0.62], [0.2, 0.75]], 10, { c: 0xffe9bd, glow: 0.95 });
      b.lathe(x, 8.9, z, [[0.92, 0], [0.92, 0.1]], 10, { c: PAL.gold });
    }
  }
}

function tunnel(b, r) {
  bed(b, 0x7d828a);
  b.extrude(vault(6.3, -0.1, 4.6, 9.6), -CHUNK, 0, { closed: false, smooth: true, seg: 8, style: (i) => (i < 2 || i > 10 ? { c: 0xf0e6d2, layer: L.BRICK, tile: 3.2 } : { c: 0xf7efe0, layer: L.PLASTER, tile: 6 }) });
  for (let t = 2; t < CHUNK; t += 4) b.extrude(vault(6.1, -0.1, 4.5, 9.35), -t - 0.28, -t + 0.28, { closed: false, smooth: true, c: t % 8 === 2 ? 0x17a9a6 : 0xe5c98f });
  for (const s of [-1, 1]) {
    P.strip(b, s * 5.4, -0.1, 1.5, 0.5, { c: 0x9a9184, top: 0xd8cdb8, skip: 'bfk' });
    for (let i = 0; i < 3; i++) P.strip(b, s * 6.15, 2.2 + i * 0.22, 0.09, 0.1, { c: [0x2b2f35, 0xb1492e, 0x2b2f35][i], skip: 'fk' });
    for (let t = 4; t < CHUNK; t += 8) {
      b.box(s * 5.95, 3.6, -t, 0.18, 0.3, 2.2, { c: 0xffdf9e, glow: 1, layerAll: true, skip: '' });
      b.box(s * 6.0, 3.5, -t, 0.14, 0.5, 2.5, { c: 0x3a4048, skip: '' });
    }
  }
  const t = r.range(10, 30); b.box(5.6, 1.4, -t, 0.3, 1.1, 0.4, { c: 0x22262b, skip: '' }); b.ball(5.55, 2.2, -t + 0.22, 0.12, 0.12, 0.06, { seg: 8, rows: 4, c: 0x34c759, glow: 1 }); b.ball(5.55, 1.75, -t + 0.22, 0.12, 0.12, 0.06, { seg: 8, rows: 4, c: 0x7a1c1c });
  P.side(b, -1, 5.95, 22, () => P.board(b, 'CHIQISH', 0, 2.8, 0, 1.8, 0.6));
}

/** Tashqaridan ko'rinadigan kirish: koshinli peshtoq */
function facade(b, z, back) {
  const w = 10.4;
  b.push(0, 0, z, back ? Math.PI : 0);
  b.arch(0, 0, -0.7, 26, 15, w, 9.6, 1.4, { c: 0xffffff, layer: L.STAR, tile: 3.2, inner: PAL.cream, topC: PAL.cream, n: 10, noBack: true });
  for (const s of [-1, 1]) {
    b.box(s * 24, 0, -0.9, 22, 9, 1.2, { c: 0xe8d3a6, layer: L.BRICK, tile: 2.6, ao: 0.3 }); b.box(s * 24, 9, -0.9, 22.3, 0.6, 1.6, { c: PAL.cream });
    b.box(s * 12.4, 0, 0.1, 1.5, 16, 1.6, { c: 0xffffff, layer: L.BAND, fit: [0.3, 3] }); P.dome(b, s * 12.4, 16, 0.1, 0.95, { drum: 0.4, ribs: 14 });
    b.box(s * 6.1, 0, 0.12, 0.9, 11, 0.3, { c: 0xffffff, layer: L.BAND, fit: [0.2, 2.4] });
  }
  b.box(0, 15, -0.7, 26.4, 0.7, 2.2, { c: PAL.cream, skip: '' });
  P.board(b, 'METRO', 0, 11.1, 0.5, 6.4, 2.6);
  b.pop();
}

export default {
  variants: [
    (b, r) => tunnel(b, r),
    (b, r) => station(b, r, THEMES[0]),
    (b, r) => station(b, r, THEMES[1]),
    (b, r) => station(b, r, THEMES[2]),
    (b, r) => station(b, r, THEMES[3]),
    // Kirish
    (b, r) => {
      bed(b, 0x9d958a);
      const t0 = 16;
      for (const s of [-1, 1]) {
        P.ground(b, s < 0 ? -70 : 4.9, s < 0 ? -4.9 : 70, 0.26, L.PAVE, 0xecd9b8, 3.2);
        b.box(s * 5.1, 0, -t0 / 2, 0.5, 2.2, t0, { c: 0xe8d3a6, layer: L.BRICK, tile: 2.6, top: PAL.cream, seg: 8 });
        for (const t of [3, 10]) P.lampOld(b, s * 6.4, -t, 0.26);
        for (const t of [6.5, 13]) P.tree(b, s * 8.4, -t, r);
        P.bush(b, s * 6.6, 0.26, -6, 0.6, r); P.bush(b, s * 6.4, 0.26, -13, 0.7, r);
      }
      facade(b, -t0, false);
      b.extrude(vault(5.6, -0.1, 4.8, 9.8), -CHUNK, -t0, { closed: false, smooth: true, seg: 8, c: 0xcfc6b4, layer: L.BRICK, tile: 3 });
      for (let t = t0 + 4; t < CHUNK; t += 5) for (const s of [-1, 1]) b.box(s * 5.4, 3.5, -t, 0.16, 0.9, 0.34, { c: 0xffdf9e, glow: 1, layerAll: true, skip: '' });
    },
    // Chiqish
    (b, r) => {
      bed(b, 0x9d958a);
      const t1 = 22;
      b.extrude(vault(5.6, -0.1, 4.8, 9.8), -t1, 0, { closed: false, smooth: true, seg: 7, c: 0xcfc6b4, layer: L.BRICK, tile: 3 });
      for (let t = 3; t < t1; t += 5) for (const s of [-1, 1]) b.box(s * 5.4, 3.5, -t, 0.16, 0.9, 0.34, { c: 0xffdf9e, glow: 1, layerAll: true, skip: '' });
      facade(b, -t1, true);
      for (const s of [-1, 1]) {
        P.ground(b, s < 0 ? -70 : 4.9, s < 0 ? -4.9 : 70, 0.26, L.PAVE, 0xecd9b8, 3.2);
        b.box(s * 5.1, 0, -(CHUNK + t1) / 2, 0.5, 2.2, CHUNK - t1, { c: 0xe8d3a6, layer: L.BRICK, tile: 2.6, top: PAL.cream, seg: 8 });
        for (const t of [27, 36]) { P.tree(b, s * 8.4, -t, r); P.lampOld(b, s * 6.4, -t + 3, 0.26); }
        b.box(s * 12, 0, -34, 5, 5, 8, { c: 0xe8d3a6, layer: L.BRICK, tile: 2.6, ao: 0.3 });
      }
    },
  ],
  /** Zona ichidagi tartib: kirish, tunnel, bekatlar, tunnel, chiqish */
  order(i, n, zone) {
    if (i === 0) return 5;
    if (i === n - 1) return 6;
    if (i === 1 || (n > 6 && i === n - 2) || (n > 6 && i === 3)) return 0;
    return 1 + (zone + (i > 3 ? 1 : 0)) % 4;
  },
};
