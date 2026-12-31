import { Builder, mixHex } from './builder.js';
import { L, sign } from './textures.js';
import { KINDS, CAR_LEN, ROOF_Y, RAMP_LEN, LANE_W } from '../config.js';
import * as P from './props.js';
import { makeRng } from '../logic/rng.js';
import { NEW_MODELS, DECOR } from './obstacles2.js';
import { PICK2, SPECIAL } from './pickups.js';

// To'siqlar, poyezdlar, tangalar va kuchaytirgichlar modellari.
// Modelning boshi z=0 da, uzunligi -z tomonga ketadi (o'yinchi +z tomondan keladi).

const { PAL } = P;
const make = (fn) => () => { const b = new Builder(); fn(b, makeRng(77)); return b.build(); };

// ---------- Poyezd ----------

const W = 1.1;
const BODY = [[-W, 0.55], [W, 0.55], [W + 0.03, 1.2], [W + 0.03, 2.55], [W - 0.12, 2.95], [W - 0.42, 3.22], [-W + 0.42, 3.22], [-W + 0.12, 2.95], [-W - 0.03, 2.55], [-W - 0.03, 1.2]];

function bogies(b, z0, z1) {
  b.box(0, 0.28, (z0 + z1) / 2, 1.7, 0.32, Math.abs(z1 - z0) - 0.6, { c: 0x23282e, skip: '' });
  for (const z of [z0 - 2.2, z1 + 2.2]) for (const q of [-0.7, 0.7]) for (const s of [-1, 1]) {
    b.push(s * 0.86, 0.34, z + q, 0, 1, 0, -s * Math.PI / 2); b.cyl(0, 0, 0, 0.34, 0.34, 0.12, 10, { c: 0x3b4249, top: 0x8a949c }); b.pop();
  }
}

function metroCar(b, head) {
  const z0 = head ? -1.0 : -0.15, z1 = -CAR_LEN + 0.15;
  bogies(b, z0, z1);
  // Yon tomon: teksturada eshik va derazalar, rangi har poyezdda boshqa
  b.extrude(BODY, z1, z0, {
    c: 0xffffff, paint: true, capC: 0xffffff,
    style: (i) => {
      if (i === 2 || i === 8) return { layer: L.TRAIN, uRep: 2, vFit: (p) => (p[1] - 0.55) / 2.45, c: 0xf6f8f9, paint: false };
      if (i === 1 || i === 9) return { layer: 0 };
      if (i >= 4 && i <= 6) return { c: 0xd9dfe3, paint: false };
      return { layer: 0 };
    },
  });
  for (const s of [-1, 1]) {
    b.box(s * (W + 0.045), 2.56, (z0 + z1) / 2, 0.05, 0.2, z0 - z1, { c: PAL.gold, skip: '' });
    b.quad([s * (W + 0.05), 0.95, s < 0 ? z1 : z0], [s * (W + 0.05), 0.95, s < 0 ? z0 : z1], [s * (W + 0.05), 1.2, s < 0 ? z0 : z1], [s * (W + 0.05), 1.2, s < 0 ? z1 : z0], { layer: L.BAND, uv: [0, 0, 9, 1] });
  }
  for (const z of [-3.6, -7, -10.4]) { b.box(0, 3.2, z, 1.15, 0.13, 1.9, { c: 0xb9c2c8, layer: L.RIB, tile: 1 }); }
  if (head) {
    // Old tomoni: qiya peshona, katta oyna, chiroqlar
    const f = (y) => (y < 1.5 ? -0.12 : -0.12 - (y - 1.5) * 0.46), ys = [0.45, 1.5, 2.5, 3.05];
    const ws = [W - 0.08, W + 0.02, W - 0.05, W - 0.36];
    for (let i = 0; i < 3; i++) {
      const a = ys[i], c = ys[i + 1], wa = ws[i], wc = ws[i + 1];
      b.quad([-wa, a, f(a)], [wa, a, f(a)], [wc, c, f(c)], [-wc, c, f(c)], { c: 0xffffff, paint: true });
      for (const s of [-1, 1]) {
        const q = [[s * wa, a, f(a)], [s * W, a, z0], [s * W, c, z0], [s * wc, c, f(c)]]; if (s < 0) q.reverse(); b.quad(...q, { c: 0xf2f4f5, paint: true });
      }
    }
    b.quad([-ws[3], 3.05, f(3.05)], [ws[3], 3.05, f(3.05)], [ws[3] - 0.1, 3.22, z0], [-ws[3] + 0.1, 3.22, z0], { c: 0xd9dfe3 });
    b.quad([-0.94, 1.62, f(1.62) + 0.02], [0.94, 1.62, f(1.62) + 0.02], [0.86, 2.62, f(2.62) + 0.02], [-0.86, 2.62, f(2.62) + 0.02], { c: 0x16202a, top: 0x4d7894 });
    b.quad([-0.7, 1.64, f(1.64) + 0.03], [-0.35, 1.64, f(1.64) + 0.03], [0.05, 2.6, f(2.6) + 0.03], [-0.3, 2.6, f(2.6) + 0.03], { c: 0x5c86a3, top: 0x9cc4da });
    b.box(0, 1.6, f(2.0) + 0.12, 0.05, 1.0, 0.04, { c: 0xdfe5e8, skip: '' });
    const s = sign('TOSHKENT'); b.quad([-0.62, 2.68, f(2.68) + 0.05], [0.62, 2.68, f(2.68) + 0.05], [0.58, 2.98, f(2.98) + 0.05], [-0.58, 2.98, f(2.98) + 0.05], { ...s });
    b.box(0, 1.22, -0.1, 2.02, 0.2, 0.06, { c: PAL.gold, skip: '' });
    for (const k of [-1, 1]) {
      b.push(k * 0.72, 0.98, -0.12, 0, 1, Math.PI / 2); b.cyl(0, 0, 0, 0.23, 0.21, 0.08, 12, { c: 0x2b3138, top: 0xfff3c9, glow: 0 }); b.disc(0, 0.09, 0, 0.17, 12, { c: 0xfff2c4, glow: 1 }); b.pop();
      b.box(k * 0.36, 0.86, -0.08, 0.24, 0.12, 0.05, { c: 0xff3b30, glow: 0.6, layerAll: true, skip: '' });
    }
    b.push(0, 0.98, -0.1, 0, 1, Math.PI / 2, 0); b.lathe(0, 0, 0, [[0.01, 0.05], [0.13, 0.03], [0.15, 0]], 8, { c: PAL.turk }); b.pop();
    b.box(0, 0.42, -0.12, 1.9, 0.26, 0.3, { c: 0x2b3138, skip: '' }); b.box(0, 0.5, 0.06, 0.34, 0.2, 0.3, { c: 0x4a525a, skip: '' });
  } else { b.box(0, 0.7, 0.05, 1.5, 1.9, 0.4, { c: 0x2b3138, skip: 'b' }); }
}

/** Yuk vagoni: paxta toylari yoki poliz mahsulotlari ustiga yopilgan soyabon */
function freightCar(b, head) {
  const z0 = -0.15, z1 = -CAR_LEN + 0.15, zm = (z0 + z1) / 2, len = z0 - z1;
  bogies(b, z0, z1);
  b.box(0, 0.55, zm, 2.16, 0.35, len, { c: 0x4a3626, skip: '' });
  b.box(0, 0.9, zm, 2.12, 2.1, len, { c: 0xffffff, paint: true, layer: L.RIB, tile: 1.6 });
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.box(s * 1.09, 0.9, z0 - i * len / 6 + (i === 0 ? -0.08 : i === 6 ? 0.08 : 0), 0.08, 2.12, 0.16, { c: 0x5a4330, skip: 'b' });
  b.box(0, 2.98, zm, 2.24, 0.14, len + 0.06, { c: 0x5a4330, skip: '' });
  b.box(0, 3.1, zm, 1.9, ROOF_Y - 3.12, len - 0.3, { c: 0xa97b4c, layer: L.WOOD, topLayer: L.WOOD, topTile: 1.8, top: 0xc99a66 });
  for (const s of [-1, 1]) b.quad([s * 1.12, 1.3, s < 0 ? zm - 1.6 : zm + 1.6], [s * 1.12, 1.3, s < 0 ? zm + 1.6 : zm - 1.6], [s * 1.12, 2.6, s < 0 ? zm + 1.6 : zm - 1.6], [s * 1.12, 2.6, s < 0 ? zm - 1.6 : zm + 1.6], { layer: L.STAR, uv: [0, 0, 2.4, 1] });
  if (head) {
    b.box(0, 1.15, z0 + 0.06, 1.7, 1.6, 0.08, { c: 0xe6c08a, layer: L.WOOD, tile: 1.7, skip: '' });
    b.quad([-0.6, 1.4, z0 + 0.12], [0.6, 1.4, z0 + 0.12], [0.6, 2.6, z0 + 0.12], [-0.6, 2.6, z0 + 0.12], { layer: L.STAR, uv: [0, 0, 1, 1] });
    for (const s of [-1, 1]) b.push(s * 0.78, 0.72, z0 + 0.1, 0, 1, Math.PI / 2).cyl(0, 0, 0, 0.14, 0.14, 0.08, 9, { c: 0x7a1c1c, top: 0xff4a3d }).pop();
  }
  b.box(0, 0.5, 0.05, 0.3, 0.2, 0.4, { c: 0x3b4249, skip: '' });
}

function ramp(b) {
  const h = ROOF_Y, n = 10, hw = 1.08;
  b.quad([-hw, 0.04, 0], [hw, 0.04, 0], [hw, h, -RAMP_LEN], [-hw, h, -RAMP_LEN], { c: 0xffffff, layer: L.WOOD, uv: [0, 0, 1, 4.4] });
  for (let i = 0; i < n; i++) { const t = (i + 0.4) / n; b.push(0, h * t, -RAMP_LEN * t, 0, 1, Math.atan2(h, RAMP_LEN)); b.box(0, 0.02, 0, 2.1, 0.07, 0.12, { c: 0x6b4526, skip: '' }); b.pop(); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { // yuqoriga ko'rsatuvchi o'qlar
    const t = 0.18 + i * 0.27, y = (q) => h * q + 0.07, z = (q) => -RAMP_LEN * q;
    const A = [0, y(t + 0.13), z(t + 0.13)], B = [s * 0.72, y(t + 0.02), z(t + 0.02)], C = [s * 0.72, y(t + 0.09), z(t + 0.09)], D = [0, y(t + 0.2), z(t + 0.2)];
    if (s < 0) b.quad(B, A, D, C, { c: 0xffc928, glow: 0.25 }); else b.quad(A, B, C, D, { c: 0xffc928, glow: 0.25 });
  }
  for (const s of [-1, 1]) {
    const q = [[s * hw, 0, 0], [s * hw, 0, -RAMP_LEN], [s * hw, h, -RAMP_LEN], [s * hw, 0.04, 0]]; if (s < 0) q.reverse(); b.quad(...q, { c: 0x17a9a6 });
    b.push(0, 0, 0); b.tube([[s * hw, 0.12, 0], [s * hw, h + 0.06, -RAMP_LEN]], 0.09, 5, { c: PAL.gold }); b.pop();
    for (let i = 1; i < 5; i++) b.box(s * (hw + 0.01), 0, -RAMP_LEN * i / 5, 0.08, h * i / 5, 0.12, { c: 0x0d6f74 });
  }
}

// ---------- To'siqlar ----------

const hz = { layer: L.HAZARD, c: 0xffffff };
const legs = (b, x, h, c = PAL.dark) => { for (const s of [-1, 1]) { b.box(s * x, 0, -0.25, 0.12, h, 0.12, { c }); b.box(s * x, 0, -0.25, 0.22, 0.08, 0.95, { c }); } };

const LOW = {
  barrier(b) {
    legs(b, 0.86, 0.96, 0xe9ecee);
    b.box(0, 0.56, -0.2, 2.16, 0.34, 0.1, { ...hz, fit: [2.2, 0.35], skip: '' }); b.box(0, 0.14, -0.2, 2.16, 0.26, 0.1, { ...hz, fit: [2.2, 0.27], skip: '' });
    for (const s of [-1, 1]) { b.cyl(s * 0.86, 0.94, -0.22, 0.1, 0.1, 0.05, 8, { c: 0x2b3138 }); b.ball(s * 0.86, 1.06, -0.22, 0.11, 0.11, 0.11, { seg: 8, rows: 5, c: 0xffa51f, glow: 1 }); }
  },
  melons(b) {
    b.box(0, 0, -0.32, 2.1, 0.42, 0.72, { c: 0xb98247, layer: L.WOOD, tile: 1.2, top: 0x6b4526 });
    for (let i = 0; i < 5; i++) P.melon(b, -0.82 + i * 0.41, 0.36, -0.2, 0.22, 1);
    for (let i = 0; i < 4; i++) P.melon(b, -0.6 + i * 0.4, 0.38, -0.5, 0.2, 0);
    for (let i = 0; i < 3; i++) P.melon(b, -0.42 + i * 0.42, 0.7, -0.34, 0.19, i % 2);
  },
  pots(b) {
    P.jar(b, -0.8, 0, -0.25, 1.15, 0xb9683a); P.jar(b, -0.18, 0, -0.32, 1.3, 0x1c7f93); P.jar(b, 0.46, 0, -0.22, 1.1, 0xc98352); P.jar(b, 0.9, 0, -0.35, 0.9, 0x8f4a28);
    b.box(0, 0, -0.28, 2.1, 0.12, 0.7, { c: 0x8a5a30 });
  },
  cones(b) {
    for (const x of [-0.84, 0, 0.84]) { b.box(x, 0, -0.25, 0.52, 0.06, 0.52, { c: 0x2b3138 }); b.lathe(x, 0.06, -0.25, [[0.2, 0, 0xf2601f], [0.15, 0.26, 0xf2601f], [0.15, 0.26, 0xffffff], [0.11, 0.46, 0xffffff], [0.11, 0.46, 0xf2601f], [0.04, 0.8, 0xf2601f]], 10, {}); }
    b.box(0, 0.66, -0.25, 1.9, 0.12, 0.05, { ...hz, fit: [2, 0.13], skip: '' });
  },
  flowers(b, r) {
    b.box(0, 0, -0.3, 2.12, 0.48, 0.66, { c: 0xffffff, layer: L.BAND, fit: [2.4, 1], top: 0x4a2f1b });
    b.box(0, 0.46, -0.3, 2.2, 0.08, 0.74, { c: PAL.cream, top: 0x3f7d34, skip: '' });
    for (let i = 0; i < 15; i++) { const x = -0.95 + i * 0.136, z = -0.3 + r.range(-0.24, 0.24), h = r.range(0.2, 0.36), c = r.pick([0xe23b3b, 0xf6c02c, 0xe85d9a]); b.lathe(x, 0.52, z, [[0.02, 0, 0x4f8f3a], [0.02, h - 0.1, 0x4f8f3a], [0.1, h, c], [0.07, h + 0.13, mixHex(c, 0xffffff, 0.3)]], 5, {}); }
  },
  bench(b) { b.push(0, 0, -0.35, 0, [1.1, 1, 1]); P.bench(b, 0, 0, 0.1, 0, 1.9); b.pop(); },
};

const HIGH = {
  board(b) {
    for (const s of [-1, 1]) { b.box(s * 1.08, 0, -0.25, 0.14, 3.0, 0.14, { c: 0xdfe5e8 }); b.box(s * 1.08, 0, -0.25, 0.4, 0.12, 0.6, { c: 0x4a525a }); }
    b.box(0, 1.28, -0.25, 2.2, 1.62, 0.16, { c: 0x22282e, skip: '' });
    b.quad([-1.02, 1.36, -0.16], [1.02, 1.36, -0.16], [1.02, 2.34, -0.16], [-1.02, 2.34, -0.16], { ...sign('PASTGA ENGASHING') });
    b.box(0, 2.42, -0.2, 2.1, 0.36, 0.16, { ...hz, fit: [2, 0.36], skip: '' }); b.box(0, 1.16, -0.22, 2.2, 0.13, 0.2, { ...hz, fit: [2.2, 0.13], skip: '' });
  },
  carpet(b) {
    for (const s of [-1, 1]) { b.lathe(s * 1.1, 0, -0.25, [[0.16, 0], [0.09, 0.2], [0.08, 2.9]], 6, { c: PAL.wood }); b.ball(s * 1.1, 3.0, -0.25, 0.13, 0.13, 0.13, { seg: 6, rows: 4, c: PAL.gold }); }
    b.tube([[-1.2, 2.86, -0.25], [1.2, 2.86, -0.25]], 0.06, 5, { c: PAL.woodD });
    b.quad([-0.98, 1.2, -0.17], [0.98, 1.2, -0.17], [0.98, 2.9, -0.21], [-0.98, 2.9, -0.21], { layer: L.CARPET, two: true });
    for (let i = 0; i < 14; i++) b.box(-0.93 + i * 0.143, 1.1, -0.17, 0.05, 0.12, 0.03, { c: 0xf0cf8a, skip: '' });
  },
  pipes(b) {
    for (const s of [-1, 1]) { b.box(s * 1.06, 0, -0.25, 0.18, 3, 0.18, { c: 0x5b646c }); b.box(s * 1.06, 0, -0.25, 0.44, 0.12, 0.6, { c: 0x4a525a }); }
    for (const [y, q, c] of [[1.38, 0.2, 0xf2b632], [1.86, 0.24, 0x17a9a6], [2.42, 0.26, 0xd8dde0]]) { b.tube([[-1.3, y, -0.25], [1.3, y, -0.25]], q, 9, { c }); for (const x of [-0.6, 0.6]) b.tube([[x - 0.07, y, -0.25], [x + 0.07, y, -0.25]], q + 0.05, 9, { c: mixHex(c, 0, 0.35) }); }
  },
  hanging(b) {
    for (const s of [-1, 1]) b.box(s * 0.8, 2.6, -0.25, 0.06, 1.4, 0.06, { c: 0x8d979f });
    b.box(0, 1.2, -0.25, 2.2, 1.45, 0.24, { c: 0x123c86, skip: '' });
    b.quad([-1.0, 1.3, -0.12], [1.0, 1.3, -0.12], [1.0, 2.2, -0.12], [-1.0, 2.2, -0.12], { ...sign('EHTIYOT: POYEZD') });
    b.box(0, 2.28, -0.2, 2.02, 0.26, 0.2, { ...hz, fit: [2, 0.27], skip: '' });
    b.box(0, 1.14, -0.25, 2.2, 0.08, 0.28, { c: 0xffc928, glow: 0.6, layerAll: true, skip: '' });
  },
  vine(b, r) {
    for (const s of [-1, 1]) { b.box(s * 1.08, 0, -0.1, 0.12, 2.8, 0.12, { c: PAL.wood }); b.box(s * 1.08, 0, -0.5, 0.12, 2.8, 0.12, { c: PAL.wood }); }
    for (let i = 0; i < 4; i++) b.box(0, 1.42 + i * 0.44, -0.3, 2.3, 0.07, 0.5, { c: PAL.woodL, skip: '' });
    for (let i = 0; i < 16; i++) b.ball(r.range(-1.05, 1.05), r.range(1.55, 2.85), -0.3 + r.range(-0.12, 0.12), r.range(0.24, 0.36), 0.22, 0.24, { seg: 6, rows: 4, c: 0x3f7d34, top: 0x93c653 });
    for (let i = 0; i < 6; i++) b.lathe(-0.9 + i * 0.36, 1.16 + (i % 2) * 0.08, -0.16, [[0.02, 0], [0.1, 0.14], [0.13, 0.32], [0.03, 0.4]], 7, { c: i % 2 ? 0x6a2c70 : 0xa9c94a });
  },
};

const MID = {
  gate(b) {
    for (const s of [-1, 1]) { b.box(s * 1.16, 0, -0.15, 0.26, 1.47, 0.3, { c: s < 0 ? 0xf2b632 : 0xdfe5e8 }); b.ball(s * 1.16, 1.55, -0.15, 0.12, 0.12, 0.12, { seg: 8, rows: 5, c: 0xff3b30, glow: 1 }); }
    b.box(0, 1.07, -0.15, 2.3, 0.24, 0.12, { ...hz, fit: [2.4, 0.24], skip: '' });
    b.box(0, 1.31, -0.15, 2.3, 0.04, 0.13, { c: 0xdfe5e8, skip: '' });
  },
};

const BLOCK = {
  crates(b) {
    const w = { layer: L.WOOD, tile: 1 }, c = [0xd9a566, 0xc48b4c, 0xe3b87d];
    b.box(-0.5, 0, -0.75, 0.96, 0.98, 1.2, { ...w, c: c[0] }); b.box(0.5, 0, -0.7, 0.96, 0.86, 1.3, { ...w, c: c[1] }); b.box(-0.1, 0.98, -0.75, 1.2, 0.92, 1.1, { ...w, c: c[2] }); b.box(0.1, 1.9, -0.75, 0.8, 0.7, 0.9, { ...w, c: c[0] });
    for (const [x, y, q, h, z] of [[-0.5, 0, 0.98, 0.98, -0.14], [0.5, 0, 0.98, 0.86, -0.04], [-0.1, 0.98, 1.22, 0.92, -0.19]]) { for (const s of [-1, 1]) b.box(x + s * (q / 2 - 0.05), y, z, 0.1, h, 0.05, { c: 0x7d5228 }); b.box(x, y + h - 0.1, z, q, 0.1, 0.05, { c: 0x7d5228, skip: '' }); b.box(x, y, z, q, 0.1, 0.05, { c: 0x7d5228, skip: '' }); }
    b.ball(0.68, 1.12, -0.6, 0.34, 0.3, 0.42, { seg: 8, rows: 5, c: 0xcbb087, top: 0xeadbb8 });
  },
  tandoor(b) {
    b.lathe(0, 0, -0.75, [[0.92, 0, 0x9a5a34], [0.98, 0.5, 0xb87345], [0.9, 1.3, 0xc98352], [0.6, 1.85, 0xd99a6a], [0.46, 1.98, 0xe2ad7f]], 14, { layer: L.PLASTER, repU: 3, repV: 2 });
    b.lathe(0, 1.98, -0.75, [[0.46, 0], [0.5, 0.12], [0.38, 0.14], [0.34, 0]], 14, { c: 0x8f4f2c }); b.disc(0, 2.0, -0.75, 0.36, 12, { c: 0xff7a26, glow: 1 });
    b.push(0, 0.32, -0.75, 0); b.arch(0, 0, 0.92, 0.8, 0.86, 0.56, 0.7, 0.16, { c: 0x7d4426, back: 0xff8a30, backGlow: 1, depth: 0.12, inner: 0x5a2f18, noBack: true }); b.pop();
    b.lathe(0, 1.08, -0.75, [[0.965, 0], [0.95, 0.24]], 14, { layer: L.BAND, repU: 5 });
    for (const [x, z] of [[-0.62, -0.2], [0.66, -0.24]]) { b.push(x, 0.02, z, 0, 1, 0.9); b.lathe(0, 0, 0, [[0.24, 0, 0xb5651d], [0.26, 0.05, 0xe0a24d], [0.12, 0.08, 0xf0c274], [0.01, 0.06, 0xc97f33]], 9, {}); b.pop(); }
    b.box(0, 2.12, -0.75, 0.9, 0.05, 0.9, { c: 0x6b4526, skip: '' }); b.box(0.2, 2.17, -0.75, 0.07, 0.43, 0.07, { c: 0x8a5a30 });
  },
  kiosk(b) {
    b.box(0, 0, -0.75, 1.9, 2.3, 1.3, { c: 0xd3222a, up: 0xe8413a, ao: 0.25 }); b.box(0, 2.3, -0.75, 2.02, 0.3, 1.42, { c: 0xf4f5f6, skip: '' });
    b.quad([-0.86, 1.62, -0.08], [0.86, 1.62, -0.08], [0.86, 2.24, -0.08], [-0.86, 2.24, -0.08], { ...sign('GAZ SUV') });
    b.box(-0.36, 0.62, -0.1, 0.86, 0.86, 0.06, { c: 0xdfe5e8, skip: '' }); b.box(-0.36, 0.7, -0.08, 0.7, 0.66, 0.08, { c: 0x24303a, skip: '' });
    for (let i = 0; i < 3; i++) b.cyl(-0.6 + i * 0.24, 0.72, -0.02, 0.07, 0.09, 0.24, 8, { c: 0x9fd8e8, glow: 0.35 });
    for (let i = 0; i < 3; i++) b.ball(0.5, 1.36 - i * 0.22, -0.08, 0.08, 0.08, 0.05, { seg: 8, rows: 4, c: [0xffc928, 0x35a85a, 0x1f9fd6][i], glow: 0.7 });
    b.box(0.5, 0.58, -0.08, 0.36, 0.16, 0.05, { c: 0x24303a, skip: '' });
  },
  concrete(b) {
    b.box(0, 0, -0.75, 1.92, 1.5, 1.4, { c: 0xc9cdd0, layer: L.PLASTER, tile: 3, ao: 0.3 }); b.box(0, 0.94, -0.04, 1.93, 0.36, 0.04, { ...hz, fit: [2, 0.37], skip: '' });
    b.box(0, 1.5, -0.75, 1.5, 1.05, 1.1, { c: 0xd9dcde, layer: L.PLASTER, tile: 3 });
    b.quad([-0.7, 1.62, -0.19], [0.7, 1.62, -0.19], [0.7, 2.42, -0.19], [-0.7, 2.42, -0.19], { ...sign("YO'L YOPIQ") });
    for (let i = 0; i < 4; i++) b.tube([[-0.5 + i * 0.33, 2.5, -0.8], [-0.5 + i * 0.33 + (i % 2 ? 0.05 : -0.05), 2.72, -0.8]], 0.03, 4, { c: 0x8a5a3a });
    for (const s of [-1, 1]) b.ball(s * 0.72, 1.6, -0.2, 0.1, 0.1, 0.1, { seg: 8, rows: 5, c: 0xffa51f, glow: 1 });
  },
};

const CART = {
  arava(b) {
    b.box(0, 0.46, -1.2, 1.55, 0.1, 2.3, { c: 0xa8703a, layer: L.WOOD, tile: 1.4, skip: '' });
    for (const s of [-1, 1]) {
      b.box(s * 0.76, 0.56, -1.2, 0.07, 0.24, 2.3, { c: 0xffffff, layer: L.BAND, fit: [4, 1], skip: '' });
      for (const z of [-0.55, -1.85]) { b.push(s * 0.88, 0.46, z, 0, 1, 0, Math.PI / 2); for (const q of [0.44]) { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; p.push([Math.cos(a) * q, 0, Math.sin(a) * q]); } b.tube(p, 0.05, 4, { c: 0x5a3418 }); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; b.tube([[Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [-Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42]], 0.025, 3, { c: 0xc48b4c }); } b.pop(); }
    }
    for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) P.melon(b, -0.46 + i * 0.46, 0.54, -0.35 - k * 0.42, 0.22, (k + i) % 2, true);
    b.box(0, 0.56, -0.08, 1.5, 0.22, 0.06, { c: 0xd3222a, skip: '' });
  },
  pallet(b) {
    for (const x of [-0.75, 0, 0.75]) b.box(x, 0, -1.2, 0.12, 0.14, 2.3, { c: 0x8a5a30 }); b.box(0, 0.14, -1.2, 1.8, 0.05, 2.3, { c: 0xc48b4c });
    b.box(0, 0.19, -1.2, 1.7, 0.78, 2.16, { c: 0xc4643f, layer: L.BRICK, tile: 1.5, topLayer: L.BRICK, topTile: 1.5, ao: 0.15 });
    for (const z of [-0.6, -1.8]) b.box(0, 0.19, z, 1.74, 0.8, 0.06, { c: 0x2b3138, skip: 'b' });
    b.box(0, 0.36, -0.1, 1.2, 0.36, 0.04, { ...hz, fit: [1.2, 0.36], skip: '' });
  },
};

function gantry(b) {
  const X = LANE_W * 1.5 + 0.45;
  for (const s of [-1, 1]) { b.box(s * X, 0, -0.3, 0.3, 3.7, 0.36, { c: 0xf2b632 }); b.box(s * X, 0, -0.3, 0.8, 0.3, 0.9, { c: 0x4a525a }); b.box(s * X, 0.3, -0.1, 0.32, 0.8, 0.04, { ...hz, fit: [0.3, 0.8], skip: '' }); }
  for (const y of [2.72, 3.5]) b.box(0, y, -0.3, X * 2, 0.12, 0.3, { c: 0xdfe5e8, skip: '' });
  for (let i = 0; i < 12; i++) { const x = -X + (i + 0.5) * X / 6; b.push(x, 3.16, -0.3, 0, 1, 0, i % 2 ? 0.7 : -0.7); b.box(0, -0.5, 0, 0.07, 1.0, 0.08, { c: 0xc3cbd0, skip: '' }); b.pop(); }
  b.box(0, 1.2, -0.3, X * 2 - 0.3, 1.52, 0.16, { c: 0x22282e, skip: '' });
  const t = ["TA'MIRLASH", 'PASTGA ENGASHING', 'DIQQAT!'];
  for (let i = 0; i < 3; i++) b.quad([(i - 1) * 2.62 - 1.2, 1.42, -0.2], [(i - 1) * 2.62 + 1.2, 1.42, -0.2], [(i - 1) * 2.62 + 1.2, 2.6, -0.2], [(i - 1) * 2.62 - 1.2, 2.6, -0.2], { ...sign(t[i]) });
  b.box(0, 1.14, -0.28, X * 2 - 0.3, 0.2, 0.24, { ...hz, fit: [8, 0.2], skip: '' });
  for (let i = 0; i < 7; i++) b.ball((i - 3) * 1.24, 2.86, -0.1, 0.09, 0.09, 0.07, { seg: 7, rows: 4, c: 0xffa51f, glow: 1 });
}

// ---------- Tanga va kuchaytirgichlar ----------

function coin(b) {
  const q = 0.42, d = 0.07, g = [0xffc21f, 0xffd95a, 0xe89a10];
  b.push(0, 0, 0, 0, 1, Math.PI / 2);
  b.lathe(0, 0, 0, [[q - 0.03, -d], [q, -d + 0.03], [q, d - 0.03], [q - 0.03, d]], 18, { c: g[0] });
  for (const s of [-1, 1]) {
    b.push(0, 0, 0, 0, 1, s < 0 ? Math.PI : 0);
    b.lathe(0, 0, 0, [[q - 0.03, d], [q - 0.09, d], [q - 0.11, d - 0.03], [0.01, d - 0.03]], 18, { c: g[1] });
    b.disc(0, d - 0.029, 0, q - 0.1, 16, { c: g[2] });
    for (let i = 0; i < 2; i++) { b.push(0, d - 0.03, 0, i * Math.PI / 4); b.box(0, 0, 0, 0.3, 0.035, 0.3, { c: g[1], top: 0xffe680 }); b.pop(); }   // 8 qirrali yulduz
    b.disc(0, d + 0.012, 0, 0.09, 10, { c: g[2] });
    b.pop();
  }
  b.pop();
}

/** Uzoqdagi tanga: xuddi shunday ko'rinadi, lekin 6 barobar yengil */
function coinFar(b) {
  const q = 0.42, d = 0.07;
  b.push(0, 0, 0, 0, 1, Math.PI / 2);
  b.lathe(0, 0, 0, [[q, -d], [q, d]], 12, { c: 0xffc21f });
  for (const s of [-1, 1]) { b.push(0, 0, 0, 0, 1, s < 0 ? Math.PI : 0); b.disc(0, d, 0, q, 12, { c: 0xffd04a }); b.disc(0, d + 0.01, 0, 0.2, 8, { c: 0xe89a10 }); b.pop(); }
  b.pop();
}

const PICKS = {
  magnet(b) {
    const p = [], c = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + Math.PI * i / 12; p.push([Math.cos(a) * 0.32, Math.sin(a) * 0.32 - 0.02, 0]); c.push(i <= 6 ? 0xe5322d : 0x1f6fd6); }
    b.tube([[-0.32, 0.18, 0], ...p, [0.32, 0.18, 0]], 0.13, 8, { colors: [0xe5322d, ...c, 0x1f6fd6] });
    for (const s of [-1, 1]) { b.cyl(s * 0.32, 0.18, 0, 0.135, 0.135, 0.2, 8, { c: 0xf4f6f8 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.tube([[s * 0.32 + s * 0.06, 0.48 + i * 0.1, 0], [s * 0.32 + s * 0.2, 0.56 + i * 0.12, 0]], 0.025, 4, { c: 0xffe27a, glow: 1 });
  },
  jetpack(b) { jetpackShape(b, 1.25); },
  shield(b) {
    b.push(0, 0, 0, 0, 1, Math.PI / 2);
    b.lathe(0, 0, 0, [[0.5, -0.06], [0.55, 0], [0.5, 0.06], [0.44, 0.06]], 20, { c: PAL.gold }); b.disc(0, 0.03, 0, 0.47, 20, { c: 0x1a4fa8 }); b.disc(0, -0.04, 0, 0.5, 20, { c: 0x5a3b22, down: true });
    for (let i = 0; i < 2; i++) { b.push(0, 0.03, 0, i * Math.PI / 4); b.box(0, 0, 0, 0.5, 0.05, 0.5, { c: 0x17a9a6, top: 0x4fd0c4 }); b.pop(); }
    for (let i = 0; i < 2; i++) { b.push(0, 0.07, 0, i * Math.PI / 4); b.box(0, 0, 0, 0.27, 0.05, 0.27, { c: PAL.gold, top: 0xffe08a }); b.pop(); }
    b.ball(0, 0.13, 0, 0.1, 0.07, 0.1, { seg: 8, rows: 4, c: 0xffffff }); b.pop();
  },
  double(b) {
    for (const [x, y, s] of [[-0.14, -0.08, 0.92], [0.17, 0.1, 1.08]]) { b.push(x, y, x * 0.6, 0, s); coin(b); b.pop(); }
    b.push(0.2, 0.12, 0.2); // "2X" belgisi
    b.box(0, -0.2, 0, 0.62, 0.4, 0.06, { c: 0xc22f45, skip: '' });
    const w = 0xffffff, z = 0.04;
    for (const [x, y, bw, bh] of [[-0.15, 0.07, 0.2, 0.05], [-0.075, -0.0, 0.05, 0.1], [-0.15, -0.025, 0.2, 0.05], [-0.225, -0.1, 0.05, 0.1], [-0.15, -0.12, 0.2, 0.05]]) b.box(x, y, z, bw, bh, 0.02, { c: w, skip: '' });
    for (const s of [-1, 1]) { b.push(0.13, 0, z, 0, 1, 0, s * 0.62); b.box(0, -0.13, 0, 0.055, 0.26, 0.02, { c: w, skip: '' }); b.pop(); }
    b.pop();
  },
};

/** Chaqmoq: zigzag yashin va atrofidagi halqa. Katta (1000 m) — oltin rangli, ikki halqali */
function bolt(b, big) {
  const s = big ? 1.22 : 1, core = big ? 0xffd23f : 0xbff4ff, rim = big ? 0xff9d2e : 0x1b8fe6;
  b.push(0, 0, 0, 0, s);
  const path = [[0.13, 0.56, 0], [-0.1, 0.1, 0], [0.09, 0.1, 0], [-0.13, -0.5, 0]];
  b.tube(path, 0.085, 6, { c: rim, glow: 0.6 });
  b.tube(path.map(([x, y]) => [x, y, 0.045]), 0.05, 5, { c: core, glow: 1 });
  b.tube(path.map(([x, y]) => [x, y, -0.045]), 0.05, 5, { c: core, glow: 1 });
  for (let i = 0; i < (big ? 2 : 1); i++) {
    b.push(0, 0, 0, i * Math.PI / 2.6, 1, Math.PI / 2);
    b.lathe(0, 0, 0, [[0.62 + i * 0.08, -0.035], [0.66 + i * 0.08, 0], [0.62 + i * 0.08, 0.035], [0.58 + i * 0.08, 0], [0.62 + i * 0.08, -0.035]], 28, { c: big ? 0xffe27a : 0x7fe8ff, glow: 1 });
    b.pop();
  }
  b.pop();
}
PICKS.lightning = (b) => bolt(b, false);
PICKS.lightningBig = (b) => bolt(b, true);

export function jetpackShape(b, s = 1) {
  b.push(0, 0, 0, 0, s);
  for (const k of [-1, 1]) {
    b.lathe(k * 0.15, -0.26, 0, [[0.09, 0, 0x2b3138], [0.115, 0.06, 0x17a9a6], [0.125, 0.3, 0x17a9a6], [0.115, 0.42, 0xf4f6f8], [0.05, 0.54, 0xe5322d], [0.01, 0.6, 0xe5322d]], 10, {});
    b.lathe(k * 0.15, -0.38, 0, [[0.11, 0], [0.06, 0.13]], 10, { c: 0x4a525a }); b.lathe(k * 0.15, -0.06, 0, [[0.13, 0], [0.13, 0.06]], 10, { c: PAL.gold });
    b.quad([k * 0.24, -0.22, 0], [k * 0.4, -0.32, 0], [k * 0.38, -0.12, 0], [k * 0.25, 0.02, 0], { c: PAL.gold, two: true });
  }
  b.box(0, -0.14, 0.02, 0.18, 0.26, 0.12, { c: 0x2b3138, skip: '' }); b.ball(0, 0.02, -0.07, 0.06, 0.06, 0.03, { seg: 8, rows: 4, c: 0x7fffd4, glow: 1 });
  b.pop();
}

/** Muhitlar chegarasidagi katta darvoza */
export function gateModel(text) {
  return make((b) => {
    const w = 10.8;
    b.arch(0, 0, 0, 21, 17.5, w, 12.6, 2.2, { c: 0xffffff, layer: L.STAR, tile: 3.4, inner: PAL.cream, topC: PAL.cream, n: 10 });
    b.box(0, 17.5, 0, 21.6, 0.7, 2.9, { c: PAL.cream, skip: '' });
    for (const s of [-1, 1]) {
      b.box(s * 5.95, 0, 0, 0.8, 13.6, 2.4, { c: 0xffffff, layer: L.BAND, fit: [0.24, 3.4] });
      b.lathe(s * 11, 0, 0, [[1.5, 0], [1.15, 18]], 12, { c: 0xe2bd86, layer: L.BRICK, repU: 3, repV: 3 }); b.lathe(s * 11, 12, 0, [[1.3, 0], [1.24, 2]], 12, { layer: L.BAND, repU: 4 });
      P.dome(b, s * 11, 18, 0, 1.4, { drum: 0.8, ribs: 16 });
    }
    for (const z of [1.2, -1.2]) { b.push(0, 13.7, z, z < 0 ? Math.PI : 0); P.board(b, text, 0, 0, 0.1, 9, 2.6); b.pop(); }
  })();
}

export { KINDS };

/** Nomi → geometriya yasovchi. Kaliti: to'siq turi yoki ko'rinishi */
export const MODELS = {
  'train:metro:head': make((b) => metroCar(b, true)),
  'train:metro:car': make((b) => metroCar(b, false)),
  'train:freight:head': make((b) => freightCar(b, true)),
  'train:freight:car': make((b) => freightCar(b, false)),
  ramp: make(ramp),
  gantry: make(gantry),
  coin: make(coin),
  'coin:far': make(coinFar),
};
for (const [group, set] of [['low', LOW], ['high', HIGH], ['mid', MID], ['block', BLOCK], ['cart', CART], ['pick', PICKS]]) {
  for (const k in set) MODELS[`${group}:${k}`] = make(set[k]);
}
for (const set of [NEW_MODELS, DECOR]) for (const k in set) MODELS[k] = make(set[k]);
for (const k in PICK2) MODELS[`pick:${k}`] = make(PICK2[k]);
for (const k in SPECIAL) MODELS[`coin:${k}`] = make(SPECIAL[k]);
MODELS['train:express:head'] = MODELS['train:metro:head']; MODELS['train:express:car'] = MODELS['train:metro:car'];
