import { L } from './textures.js';
import { PAL } from './props.js';

// Yangi kuchaytirgichlar modellari: har birining o'z shakli va rangi bor (yo'lda aylanib, o'z rangida nurlanib turadi)
const PI = Math.PI;
const coinDisc = (b, x, y, z, q = 0.3, c = 0xffc21f) => { b.push(x, y, z, 0, 1, PI / 2); b.lathe(0, -0.05, 0, [[q, 0], [q, 0.1]], 14, { c }); b.disc(0, 0.05, 0, q, 14, { c: 0xffd04a }); b.disc(0, -0.05, 0, q, 14, { c: 0xffd04a, down: true }); b.pop(); };
const face = (b, z = 0.05) => { b.push(0, 0, z, 0, 1, PI / 2); return b; };
/** Raqamli medal: "3X", "5X" */
function medal(b, digit, c, ring) {
  face(b); b.lathe(0, -0.07, 0, [[0.5, 0], [0.5, 0.14]], 22, { c: ring }); b.disc(0, 0.07, 0, 0.47, 22, { c }); b.disc(0, -0.07, 0, 0.47, 22, { c, down: true }); b.pop();
  const w = 0xffffff, z = 0.09, seg = (x, y, bw, bh) => b.box(x, y, z, bw, bh, 0.03, { c: w, skip: '' });
  if (digit === 3) { seg(-0.17, 0.17, 0.2, 0.05); seg(-0.17, 0.0, 0.2, 0.05); seg(-0.17, -0.17, 0.2, 0.05); seg(-0.07, 0.0, 0.05, 0.36); }
  else { seg(-0.17, 0.17, 0.2, 0.05); seg(-0.25, 0.08, 0.05, 0.14); seg(-0.17, 0.0, 0.2, 0.05); seg(-0.07, -0.09, 0.05, 0.14); seg(-0.17, -0.17, 0.2, 0.05); }
  for (const s of [-1, 1]) { b.push(0.16, 0, z, 0, 1, 0, s * 0.62); b.box(0, -0.15, 0, 0.055, 0.3, 0.03, { c: w, skip: '' }); b.pop(); }
}

export const PICK2 = {
  superJump(b) {                                   // prujina va taglik
    const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * PI * 8; p.push([Math.cos(a) * 0.22, -0.32 + i / 48 * 0.55, Math.sin(a) * 0.22]); }
    b.tube(p, 0.04, 5, { c: 0x35c46a, glow: 0.4 });
    b.box(0, 0.24, -0.02, 0.62, 0.12, 0.34, { c: 0x2f6fb5, top: 0xffffff }); b.box(-0.1, 0.36, 0, 0.36, 0.18, 0.3, { c: 0xffffff });
  },
  lowGrav(b) {                                     // yarim oy va yulduzchalar
    const p = []; for (let i = 0; i <= 24; i++) { const a = -PI * 0.75 + i / 24 * PI * 1.5; p.push([Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0]); }
    b.tube(p, 0.13, 8, { c: 0xfff2b0, glow: 0.7 });
    for (const [x, y] of [[0.42, 0.32], [0.5, -0.1], [0.25, -0.42]]) b.ball(x, y, 0.05, 0.07, 0.07, 0.07, { seg: 6, rows: 4, c: 0xffffff, glow: 1 });
  },
  slowmo(b) {                                      // qum soat
    for (const y of [-0.42, 0.42]) b.cyl(0, y - 0.04, 0, 0.32, 0.32, 0.08, 12, { c: PAL.wood });
    b.lathe(0, -0.38, 0, [[0.25, 0], [0.08, 0.36], [0.25, 0.76]], 12, { c: 0xbfeaff, glow: 0.4 });
    b.lathe(0, -0.38, 0, [[0.2, 0], [0.06, 0.18], [0.01, 0.3]], 10, { c: 0xf2b632 });
    for (const s of [-1, 1]) b.box(s * 0.3, -0.38, 0, 0.05, 0.76, 0.05, { c: PAL.woodD });
  },
  star(b) {                                        // besh qirrali yulduz
    const pts = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.22 : 0.52; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = 0; i < 10; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 10]; b.quad([0, 0, 0.12], [x0, y0, 0], [x1, y1, 0], [0, 0, 0.12], { c: 0xffd23f, glow: 0.5 }); b.quad([0, 0, -0.12], [x1, y1, 0], [x0, y0, 0], [0, 0, -0.12], { c: 0xffb020, glow: 0.5 }); }
  },
  ghost(b) {                                       // arvoh: boshi va to'lqinsimon etagi
    b.ball(0, 0.12, 0, 0.34, 0.36, 0.3, { seg: 12, rows: 8, c: 0xeaf4ff, glow: 0.5 });
    b.lathe(0, -0.4, 0, [[0.36, 0], [0.34, 0.52]], 12, { c: 0xeaf4ff, glow: 0.5 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.ball(Math.cos(a) * 0.3, -0.42, Math.sin(a) * 0.26, 0.1, 0.1, 0.1, { seg: 6, rows: 4, c: 0xeaf4ff }); }
    for (const s of [-1, 1]) b.ball(s * 0.12, 0.2, 0.28, 0.06, 0.08, 0.03, { seg: 6, rows: 4, c: 0x1b2a4a });
  },
  shrink(b) {                                      // ichkariga qaragan to'rt o'q
    for (let i = 0; i < 4; i++) { b.push(0, 0, 0, 0, 1, 0, i * PI / 2); b.box(-0.04, 0.22, -0.04, 0.08, 0.3, 0.08, { c: 0xff7ad6, glow: 0.5 }); b.lathe(0, 0.22, 0, [[0.14, 0], [0.0, -0.16]], 8, { c: 0xff7ad6, glow: 0.6 }); b.pop(); }
    b.ball(0, 0, 0, 0.12, 0.12, 0.12, { seg: 8, rows: 5, c: 0xffffff, glow: 1 });
  },
  triple(b) { medal(b, 3, 0x7b3fd6, 0xffd23f); },
  quint(b) { medal(b, 5, 0xd8232a, 0xffd23f); b.push(0, 0, 0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[0.62, -0.03], [0.66, 0], [0.62, 0.03], [0.58, 0], [0.62, -0.03]], 26, { c: 0xffe27a, glow: 1 }); b.pop(); },
  coinRush(b) { for (const [x, y] of [[-0.24, -0.16], [0.24, -0.16], [0, 0.24]]) coinDisc(b, x, y, 0, 0.26); b.ball(0, 0.02, 0.12, 0.08, 0.08, 0.03, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); },
  superMagnet(b) {
    const p = [], c = []; for (let i = 0; i <= 12; i++) { const a = PI + PI * i / 12; p.push([Math.cos(a) * 0.4, Math.sin(a) * 0.4 - 0.02, 0]); c.push(0xffc21f); }
    b.tube([[-0.4, 0.24, 0], ...p, [0.4, 0.24, 0]], 0.15, 8, { colors: [0xffc21f, ...c, 0xffc21f], glow: 0.3 });
    for (const s of [-1, 1]) b.cyl(s * 0.4, 0.24, 0, 0.155, 0.155, 0.22, 8, { c: 0xffffff });
    for (let k = 0; k < 2; k++) { const q = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * PI * 2; q.push([Math.cos(a) * (0.62 + k * 0.12), Math.sin(a) * (0.62 + k * 0.12), 0]); } b.tube(q, 0.02, 4, { c: 0xff6a5a, glow: 1 }); }
  },
  vacuum(b) {                                      // voronka
    b.lathe(0, -0.3, 0, [[0.06, 0], [0.12, 0.25], [0.48, 0.62], [0.5, 0.66]], 16, { c: 0x2fb5a8, glow: 0.2 });
    b.lathe(0, -0.3, 0, [[0.44, 0.6], [0.1, 0.24]], 16, { c: 0x0d3d45 });
    b.tube([[0, -0.3, 0], [0, -0.48, 0.1], [0.25, -0.55, 0.2]], 0.06, 6, { c: 0x4a525a });
  },
  coinTrail(b) { for (let i = 0; i < 4; i++) coinDisc(b, -0.36 + i * 0.24, -0.25 + i * 0.17, -0.1 + i * 0.07, 0.17); },
  autopilot(b) {                                   // robot boshi
    b.box(0, -0.25, -0.22, 0.6, 0.5, 0.44, { c: 0xdfe5e8, top: 0xffffff });
    b.box(0, -0.12, 0.0, 0.46, 0.22, 0.03, { c: 0x16202a, skip: '' });
    for (const s of [-1, 1]) b.ball(s * 0.12, -0.01, 0.02, 0.06, 0.06, 0.03, { seg: 8, rows: 4, c: 0x35e0ff, glow: 1 });
    b.cyl(0, 0.25, -0.22, 0.02, 0.02, 0.22, 6, { c: 0x4a525a }); b.ball(0, 0.5, -0.22, 0.07, 0.07, 0.07, { seg: 6, rows: 4, c: 0xff3b30, glow: 1 });
    for (const s of [-1, 1]) b.cyl(s * 0.34, -0.06, -0.22, 0.08, 0.08, 0.1, 8, { c: 0x2f6fb5 });
  },
  coinBomb(b) {                                    // bomba va pilik
    b.ball(0, -0.05, 0, 0.38, 0.38, 0.38, { seg: 12, rows: 8, c: 0x2b3138, top: 0x5b646c });
    b.cyl(0, 0.3, 0, 0.1, 0.1, 0.1, 8, { c: 0xf2b632 }); b.tube([[0, 0.4, 0], [0.08, 0.52, 0], [0.18, 0.56, 0]], 0.025, 4, { c: 0x8a5a30 });
    b.ball(0.2, 0.58, 0, 0.07, 0.07, 0.07, { seg: 6, rows: 4, c: 0xffa51f, glow: 1 }); coinDisc(b, 0, -0.05, 0.36, 0.16);
  },
  extraLife(b) {                                   // yurak
    for (const s of [-1, 1]) b.ball(s * 0.17, 0.1, 0, 0.24, 0.24, 0.18, { seg: 10, rows: 7, c: 0xe5322d, glow: 0.35 });
    b.push(0, 0.02, 0, 0, 1, PI); b.lathe(0, 0, 0, [[0.36, 0], [0.0, 0.42]], 12, { c: 0xe5322d, glow: 0.35 }); b.pop();
    b.box(0.32, 0.25, 0.05, 0.18, 0.05, 0.05, { c: 0xffffff, glow: 1, skip: '' }); b.box(0.385, 0.185, 0.05, 0.05, 0.18, 0.05, { c: 0xffffff, glow: 1, skip: '' });
  },
  mystery(b) {                                     // savol belgili quti
    b.box(0, -0.32, -0.32, 0.64, 0.64, 0.64, { c: 0x7b3fd6, layer: L.GIRIH, tile: 1 });
    for (const [x, y] of [[-0.32, -0.32], [0.32, -0.32]]) b.box(x, y, -0.32, 0.06, 0.64, 0.66, { c: 0xffd23f, skip: '' });
    const w = { c: 0xffffff, glow: 0.8, skip: '' }; b.box(-0.04, 0.14, 0.01, 0.2, 0.06, 0.03, w); b.box(0.06, 0.04, 0.01, 0.06, 0.12, 0.03, w); b.box(-0.01, -0.03, 0.01, 0.06, 0.08, 0.03, w); b.box(-0.01, -0.17, 0.01, 0.06, 0.06, 0.03, w);
  },
  scorePack(b) {                                   // tanga xalta
    b.ball(0, -0.1, 0, 0.36, 0.34, 0.32, { seg: 10, rows: 7, c: 0xc9a06a, top: 0xe0c08a });
    b.lathe(0, 0.18, 0, [[0.12, 0], [0.18, 0.14], [0.08, 0.2]], 10, { c: 0xc9a06a }); b.cyl(0, 0.2, 0, 0.13, 0.13, 0.04, 10, { c: 0xd8232a });
    b.ball(0, -0.08, 0.31, 0.13, 0.13, 0.03, { seg: 8, rows: 5, c: 0xffd23f, glow: 0.6 });
  },
  bonusDist(b) {                                   // oldinga o'q
    b.box(-0.09, -0.36, -0.09, 0.18, 0.48, 0.18, { c: 0x35c46a });
    b.lathe(0, 0.1, 0, [[0.3, 0], [0.0, 0.36]], 12, { c: 0x35c46a, glow: 0.3 });
    for (const s of [-1, 1]) b.box(s * 0.3 - 0.05, -0.1, 0.0, 0.1, 0.03, 0.03, { c: 0xffffff, glow: 1, skip: '' });
  },
  clearPath(b) {                                   // shamol uyurmasi
    for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI * 1.6 + k * 2.1, r = 0.15 + i / 26 * 0.35; p.push([Math.cos(a) * r, -0.3 + k * 0.28 + i / 26 * 0.1, Math.sin(a) * r]); } b.tube(p, 0.04, 5, { c: [0x7fe8ff, 0xffffff, 0x4fc3f7][k], glow: 0.6 }); }
  },
};

/** Maxsus yig'iladiganlar: javohir va oltin do'ppi (tanga kabi yig'iladi) */
export const SPECIAL = {
  gem(b) { b.lathe(0, -0.35, 0, [[0.0, 0], [0.32, 0.38], [0.24, 0.52], [0.0, 0.6]], 8, { c: 0x2fd0ff, glow: 0.7, gloss: 0.9 }); },
  doppi(b) {
    b.lathe(0, -0.25, 0, [[0.42, 0], [0.42, 0.22], [0.38, 0.32], [0.24, 0.44], [0.0, 0.48]], 4, { c: 0xffc21f, glow: 0.45, gloss: 0.8, metal: 0.7 });
    b.lathe(0, -0.25, 0, [[0.43, 0.02], [0.43, 0.12]], 4, { c: 0x1b1b1b });
    for (let i = 0; i < 4; i++) { b.push(0, -0.1, 0, i * Math.PI / 2 + Math.PI / 4); b.box(-0.05, 0, 0.33, 0.1, 0.18, 0.02, { c: 0xffffff, skip: '' }); b.pop(); }
  },
};

/** Bosh kiyimlar (Bola uchun): birlik o'lchamda (radius 1, balandlik ~0,9), boshga qarab kattalashtiriladi */
function doppiHat(b, gold) {
  const c = gold ? 0xffc21f : 0x171717, o = gold ? { c, glow: 0.2, gloss: 0.85, metal: 0.75 } : { c, gloss: 0.25 };
  b.push(0, 0, 0, Math.PI / 4);
  b.lathe(0, 0, 0, [[1.0, 0], [1.0, 0.5], [0.93, 0.68], [0.6, 0.84], [0, 0.88]], 4, o);
  b.lathe(0, 0, 0, [[1.03, -0.01], [1.03, 0.16]], 4, { c: gold ? 0x9a6400 : 0x0b0b0b });
  b.pop();
  // har yonida oq "qalampir" naqshi (Chust do'ppisi)
  const w = gold ? 0x7a3f00 : 0xf4f4f0;
  for (let i = 0; i < 4; i++) {
    b.push(0, 0, 0, i * Math.PI / 2);
    b.box(0, 0.2, 0.712, 0.22, 0.12, 0.02, { c: w, skip: '' }); b.box(0, 0.32, 0.712, 0.14, 0.12, 0.02, { c: w, skip: '' }); b.box(0, 0.44, 0.69, 0.07, 0.1, 0.02, { c: w, skip: '' });
    b.box(-0.42, 0.24, 0.712, 0.08, 0.16, 0.02, { c: w, skip: '' }); b.box(0.42, 0.24, 0.712, 0.08, 0.16, 0.02, { c: w, skip: '' });
    b.pop();
  }
}
export const HATS = { hatDoppi: (b) => doppiHat(b, false), hatGold: (b) => doppiHat(b, true) };
