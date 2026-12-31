import { L, sign } from './textures.js';
import { PAL } from './props.js';
import * as T from './kit/things.js';

// Yangi to'siqlar modellari (js/logic/obstacles.js dagi katalog bo'yicha).
// Model boshi z=0 da, -z tomonga cho'ziladi. Harakatlanuvchi qismlar (shlagbaum, aylanuvchi to'sin, mayatnik)
// aylanish nuqtasi koordinata boshida bo'ladigan qilib yasalgan — o'yinda shu nuqta atrofida buriladi.

const hz = { layer: L.HAZARD, c: 0xffffff };
const PI = Math.PI;
const hcyl = (b, x, y, z, r, len, seg, o) => { b.push(x, y, z, 0, 1, 0, PI / 2); b.cyl(0, -len / 2, 0, r, r, len, seg, o); b.pop(); };   // X o'qi bo'ylab
const zcyl = (b, x, y, z, r, len, seg, o) => { b.push(x, y, z, 0, 1, PI / 2); b.cyl(0, -len / 2, 0, r, r, len, seg, o); b.pop(); };    // Z o'qi bo'ylab
const lamp = (b, x, y, z, c = 0xff3b30) => b.ball(x, y, z, 0.11, 0.11, 0.11, { seg: 8, rows: 5, c, glow: 1 });

function crate(b, x, y, z, s = 1, c = 0xd9a566) {
  b.box(x, y, z - 0.5 * s, 1.0 * s, 1.0 * s, 1.0 * s, { c, layer: L.WOOD, tile: 1 });
  for (const q of [-1, 1]) b.box(x + q * 0.45 * s, y, z - 0.02, 0.1 * s, s, 0.04, { c: 0x7d5228, skip: '' });
}

export const NEW_MODELS = {
  // ---------- Ikki yo'lakli ----------
  'wideLow:barrier'(b) {
    for (const x of [-2.1, -0.7, 0.7, 2.1]) { b.box(x, 0, -0.25, 0.12, 0.95, 0.12, { c: 0xe9ecee }); b.box(x, 0, -0.25, 0.5, 0.06, 0.5, { c: 0x4a525a }); }
    b.box(0, 0.56, -0.25, 4.6, 0.32, 0.1, { ...hz, fit: [4.6, 0.33], skip: '' }); b.box(0, 0.16, -0.25, 4.6, 0.24, 0.1, { ...hz, fit: [4.6, 0.25], skip: '' });
    for (const x of [-2.1, 0, 2.1]) lamp(b, x, 1.0, -0.25, 0xffa51f);
  },
  'wideLow:sandbags'(b) {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) b.ball(-2.1 + i * 0.52 + row * 0.26, 0.16 + row * 0.27, -0.3, 0.29, 0.16, 0.22, { seg: 8, rows: 4, c: 0xc9b07a, top: 0xdcc796 });
  },
  'wideHigh:banner'(b) {
    for (const s of [-1, 1]) { b.box(s * 2.35, 0, -0.25, 0.16, 3.1, 0.16, { c: 0xdfe5e8 }); b.box(s * 2.35, 0, -0.25, 0.46, 0.12, 0.6, { c: 0x4a525a }); }
    b.box(0, 1.25, -0.25, 4.6, 1.5, 0.12, { c: 0x1a4fa8, skip: '' });
    b.quad([-2.1, 1.38, -0.18], [2.1, 1.38, -0.18], [2.1, 2.62, -0.18], [-2.1, 2.62, -0.18], { layer: L.SUZANI, uv: [0, 0, 3, 1] });
    b.box(0, 1.17, -0.25, 4.7, 0.12, 0.18, { ...hz, fit: [4.6, 0.13], skip: '' });
  },
  'wideHigh:pipeline'(b) {
    for (const s of [-1, 1]) { b.box(s * 2.4, 0, -0.25, 0.22, 3.2, 0.22, { c: 0x5b646c }); b.box(s * 2.4, 0, -0.25, 0.5, 0.12, 0.6, { c: 0x4a525a }); }
    for (const [y, q, c] of [[1.42, 0.22, 0xf2b632], [1.95, 0.26, 0x17a9a6], [2.55, 0.24, 0xd8dde0]]) { hcyl(b, 0, y, -0.25, q, 5, 10, { c }); for (const x of [-1.2, 0, 1.2]) hcyl(b, x, y, -0.25, q + 0.05, 0.16, 10, { c: 0x6b7480 }); }
    b.box(0, 1.17, -0.25, 4.8, 0.1, 0.12, { ...hz, fit: [4.8, 0.1], skip: '' });
  },
  // ---------- Bir yo'lakli, qo'zg'almas ----------
  'pit:pit'(b) {
    b.box(0, -0.05, -0.8, 2.0, 0.07, 1.6, { c: 0x1d1a17, skip: '' });
    b.box(0, -0.02, -0.8, 1.7, 0.04, 1.3, { c: 0x0d0b09, skip: '' });
    for (const [x, z] of [[-1, 0.02], [1, 0.02], [-1, -1.62], [1, -1.62]]) b.lathe(x, 0, z, [[0.2, 0, 0xf2601f], [0.12, 0.3, 0xffffff], [0.09, 0.5, 0xf2601f], [0.03, 0.7, 0xf2601f]], 8, {});
    b.box(0, 0.4, 0.02, 2.0, 0.08, 0.04, { ...hz, fit: [2, 0.08], skip: '' });
    b.box(0, 0, -0.8, 2.1, 0.06, 0.08, { c: 0x8a7f72 }); b.box(0, 0, -1.62, 2.1, 0.06, 0.08, { c: 0x8a7f72 });
  },
  'log:log'(b) {
    hcyl(b, 0, 0.36, -0.45, 0.36, 2.3, 12, { c: 0x7a4f2a, layer: L.WOOD, top: 0xc9a06a });
    for (const s of [-1, 1]) b.disc(s * 1.15, 0.36, -0.45, 0.34, 12, { c: 0xd9b382 });
    b.box(0.5, 0.65, -0.45, 0.06, 0.3, 0.06, { c: 0x5a3a1c }); b.ball(0.5, 0.98, -0.45, 0.2, 0.14, 0.2, { seg: 6, rows: 4, c: 0x3f7d34 });
  },
  'log:pipe'(b) {
    hcyl(b, 0, 0.38, -0.45, 0.38, 2.2, 14, { c: 0x9aa4ad, top: 0xc9d1d7 });
    for (const s of [-1, 1]) { b.disc(s * 1.1, 0.38, -0.45, 0.36, 14, { c: 0x23282e }); hcyl(b, s * 0.8, 0.38, -0.45, 0.42, 0.12, 14, { c: 0x6b7480 }); }
  },
  'low:hay'(b) { for (const x of [-0.6, 0.6]) { b.box(x, 0, -0.45, 1.1, 0.8, 0.8, { c: 0xd9b55a, layer: L.FIELD, tile: 1, top: 0xe8c96b }); for (const z of [-0.1, -0.8]) b.box(x, 0, z, 1.12, 0.82, 0.04, { c: 0xa0522d, skip: '' }); } },
  'low:tyres'(b) { for (const [x, y] of [[-0.62, 0], [0.62, 0], [0, 0.34]]) { b.push(x, y + 0.3, -0.35, 0, 1, 0, PI / 2); b.lathe(0, -0.18, 0, [[0.3, 0], [0.34, 0.08], [0.34, 0.28], [0.3, 0.36], [0.18, 0.36], [0.18, 0]], 12, { c: 0x22262a }); b.pop(); } },
  'low:sandbag'(b) { for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) b.ball(-0.8 + i * 0.52 + row * 0.26, 0.16 + row * 0.27, -0.3, 0.29, 0.16, 0.22, { seg: 8, rows: 4, c: 0xc9b07a, top: 0xdcc796 }); },
  'high:lanterns'(b) {
    for (const s of [-1, 1]) b.lathe(s * 1.1, 0, -0.25, [[0.12, 0], [0.08, 3.0]], 6, { c: PAL.wood });
    b.tube([[-1.15, 2.95, -0.25], [0, 2.7, -0.25], [1.15, 2.95, -0.25]], 0.03, 4, { c: 0x2b3138 });
    for (let i = 0; i < 5; i++) { const x = -0.88 + i * 0.44, y = 1.62 + Math.abs(x) * 0.18; b.box(x, y + 0.55, -0.25, 0.02, 0.5, 0.02, { c: 0x2b3138 }); b.lathe(x, y, -0.25, [[0.06, 0], [0.2, 0.14], [0.21, 0.34], [0.07, 0.5]], 8, { c: [0xd8232a, 0xf6c02c, 0x1f9fd6][i % 3], glow: 0.8 }); }
    b.box(0, 1.2, -0.25, 2.2, 0.06, 0.06, { c: 0xf6c02c, glow: 0.5, skip: '' });
  },
  'high:pipeline'(b) {
    for (const s of [-1, 1]) { b.box(s * 1.06, 0, -0.25, 0.18, 3.1, 0.18, { c: 0x5b646c }); b.box(s * 1.06, 0, -0.25, 0.44, 0.12, 0.6, { c: 0x4a525a }); }
    hcyl(b, 0, 1.55, -0.25, 0.34, 2.6, 12, { c: 0xd84a2a }); hcyl(b, 0, 2.3, -0.25, 0.26, 2.6, 12, { c: 0x9aa4ad });
    b.box(0, 1.18, -0.25, 2.3, 0.08, 0.1, { ...hz, fit: [2.3, 0.08], skip: '' });
  },
  'mid:arch'(b) {
    for (const s of [-1, 1]) b.box(s * 1.14, 0, -0.2, 0.22, 1.5, 0.3, { c: 0x17a9a6 });
    b.box(0, 1.05, -0.2, 2.5, 0.34, 0.3, { c: 0xffffff, layer: L.MAJOLICA, tile: 1, skip: '' });
    b.box(0, 1.39, -0.2, 2.5, 0.06, 0.32, { c: PAL.gold, skip: '' });
  },
  'block:rubble'(b, r) {
    for (let i = 0; i < 9; i++) { const q = r.range(0.35, 0.7); b.ball(r.range(-0.75, 0.75), q * 0.7 + (i > 5 ? 0.7 : 0), -0.75 + r.range(-0.5, 0.5), q, q * 0.8, q, { seg: 6, rows: 4, c: 0x8a7f72, top: 0xb3a998 }); }
    b.ball(0, 1.6, -0.75, 0.5, 0.45, 0.5, { seg: 6, rows: 4, c: 0x7a6f63 });
  },
  'block:pipes'(b) {
    for (const [x, y] of [[-0.55, 0], [0.55, 0], [0, 0.95]]) { zcyl(b, x, y + 0.5, -0.75, 0.5, 1.5, 12, { c: 0xc9cdd0, layer: L.PLASTER, tile: 2 }); b.push(x, y + 0.5, 0, 0, 1, PI / 2); b.disc(0, 0.01, 0, 0.38, 12, { c: 0x3b4249 }); b.pop(); }
    b.box(0, 1.95, -0.75, 1.9, 0.08, 0.1, { ...hz, fit: [2, 0.08], skip: '' });
  },
  'block:buffer'(b) {
    b.box(0, 0, -0.9, 2.0, 1.1, 1.2, { c: 0x6b4a2a, layer: L.WOOD, tile: 1 });
    b.box(0, 1.1, -0.9, 2.0, 0.5, 0.5, { c: 0xd8232a, skip: '' }); b.box(0, 1.1, -0.62, 2.0, 0.5, 0.06, { ...hz, fit: [2, 0.5], skip: '' });
    for (const s of [-0.65, 0.65]) { zcyl(b, s, 0.85, -0.2, 0.18, 0.5, 10, { c: 0x9aa4ad }); b.push(s, 0.85, 0.05, 0, 1, PI / 2); b.disc(0, 0, 0, 0.3, 12, { c: 0x2b3138 }); b.pop(); }
    lamp(b, 0, 1.9, -0.9);
  },
  'block:tank'(b) {
    b.box(0, 0, -0.75, 1.8, 0.3, 1.4, { c: 0x4a525a });
    zcyl(b, 0, 1.1, -0.75, 0.82, 1.4, 14, { c: 0x2f8f6a, top: 0x49b088 });
    for (const z of [-0.15, -1.35]) { b.push(0, 1.1, z, 0, 1, PI / 2); b.lathe(0, 0, 0, [[0.84, 0], [0.84, 0.06]], 14, { c: 0x1d5f46 }); b.pop(); }
    b.cyl(0, 1.9, -0.75, 0.16, 0.16, 0.4, 8, { c: 0x9aa4ad });
  },
  'block:container'(b) {
    b.box(0, 0, -0.75, 1.95, 2.5, 1.5, { c: 0xc9532e, layer: L.RIB, tile: 0.6, ao: 0.2 });
    b.box(0, 0.1, -0.02, 1.8, 2.3, 0.05, { c: 0xa8401f, skip: '' });
    for (const x of [-0.3, 0.3]) b.box(x, 0.3, 0.01, 0.06, 1.9, 0.05, { c: 0x5a2410, skip: '' });
  },
  // ---------- Ko'rinishi o'zgaradiganlar (harakat o'yinda qo'shiladi) ----------
  'block:craneCrate'(b) {
    crate(b, -0.5, 0, -0.25, 0.98); crate(b, 0.5, 0, -0.3, 0.98, 0xc48b4c); crate(b, 0, 0.98, -0.28, 1.0, 0xe3b87d);
    for (const x of [-0.35, 0.35]) b.tube([[0, 7.6, -0.75], [x, 1.98, -0.4], [x, 1.98, -1.1]], 0.02, 4, { c: 0x2b3138 });
    b.box(-0.06, 7.6, -0.81, 0.12, 0.4, 0.12, { c: 0xf2b632 });
  },
  'block:rockfall'(b, r) {
    for (let i = 0; i < 6; i++) { const q = r.range(0.5, 0.85); b.ball(r.range(-0.6, 0.6), q * 0.8 + (i > 3 ? 0.8 : 0), -0.75 + r.range(-0.4, 0.4), q, q * 0.85, q, { seg: 6, rows: 4, c: 0x9a6a4a, top: 0xb8866a }); }
  },
  'low:fallSign'(b) {
    b.box(0, 0, -0.35, 2.2, 0.75, 0.5, { c: 0x22282e });
    b.quad([-1.0, 0.76, -0.12], [1.0, 0.76, -0.12], [1.0, 0.76, -0.58], [-1.0, 0.76, -0.58], { ...sign('DIQQAT!') });
    b.box(0, 0.06, -0.06, 2.2, 0.2, 0.06, { ...hz, fit: [2.2, 0.2], skip: '' });
  },
  'block:bollards'(b) {
    b.box(0, -0.06, -0.75, 2.1, 0.08, 1.4, { c: 0x3b4249, skip: '' });
    for (const x of [-0.7, 0, 0.7]) for (const z of [-0.3, -1.2]) { b.cyl(x, 0, z, 0.2, 0.2, 2.4, 10, { c: 0x2b3138 }); b.cyl(x, 1.9, z, 0.205, 0.205, 0.25, 10, { ...hz }); lamp(b, x, 2.45, z, 0xffa51f); }
  },
  'low:popBarrier'(b) {
    b.box(0, 0, -0.3, 2.1, 0.85, 0.45, { c: 0x4a525a, top: 0x6b7480 });
    b.box(0, 0.35, -0.06, 2.1, 0.45, 0.04, { ...hz, fit: [2.1, 0.45], skip: '' });
    for (const x of [-0.8, 0, 0.8]) lamp(b, x, 0.92, -0.3);
  },
  'block:geyser'(b) {
    b.cyl(0, 0, -0.75, 0.6, 0.7, 0.3, 12, { c: 0x5b646c });
    b.lathe(0, 0.3, -0.75, [[0.45, 0], [0.62, 0.8], [0.5, 1.6], [0.7, 2.3], [0.35, 2.7], [0.05, 2.9]], 12, { c: 0xbfeaff, glow: 0.55 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.ball(Math.cos(a) * 0.7, 2.5 + (i % 2) * 0.3, -0.75 + Math.sin(a) * 0.5, 0.22, 0.22, 0.22, { seg: 6, rows: 4, c: 0xe6f8ff, glow: 0.6 }); }
  },
  // Shlagbaum: aylanish nuqtasi (ustun boshi) koordinata boshida, to'sin +x tomonga
  'high:crossArm'(b) {
    b.box(0, -0.15, -0.25, 2.3, 0.3, 0.12, { c: 0xffffff, layer: L.HAZARD, fit: [2.3, 0.3], skip: '' });
    for (const x of [0.6, 1.2, 1.8]) b.box(x, -0.45, -0.25, 0.03, 0.3, 0.03, { c: 0xd8232a });
    lamp(b, 2.2, 0, -0.25);
  },
  'high:boomGate'(b) {
    b.box(0, -0.12, -0.25, 2.3, 0.24, 0.14, { c: 0xffffff, layer: L.HAZARD, fit: [2.3, 0.24], skip: '' });
    b.quad([0.7, 0.13, -0.17], [1.5, 0.13, -0.17], [1.5, 0.55, -0.17], [0.7, 0.55, -0.17], { ...sign('DIQQAT!') });
  },
  'block:slideGate'(b) {
    b.box(0, 0, -0.5, 2.0, 2.5, 0.16, { c: 0x6b7480, skip: '' });
    for (let i = 0; i < 9; i++) b.box(-0.88 + i * 0.22, 0.1, -0.4, 0.05, 2.3, 0.05, { c: 0x9aa4ad, skip: '' });
    b.box(0, 1.2, -0.4, 2.0, 0.35, 0.06, { ...hz, fit: [2, 0.35], skip: '' });
    for (const x of [-0.8, 0.8]) b.cyl(x, 0, -0.5, 0.12, 0.12, 0.15, 8, { c: 0x2b3138 });
  },
  'block:excavator'(b) {
    b.box(0, 0, -0.75, 1.9, 0.45, 1.5, { c: 0x2b3138 });
    for (const x of [-0.72, 0.72]) b.box(x, 0.05, -0.75, 0.4, 0.4, 1.6, { c: 0x3b4249, layer: L.RIB, tile: 0.5 });
    b.box(0, 0.45, -0.85, 1.6, 0.95, 1.2, { c: 0xf2b632 }); b.box(0.3, 1.4, -0.95, 0.8, 0.85, 0.9, { c: 0xf2b632 });
    b.box(0.3, 1.55, -0.49, 0.7, 0.55, 0.04, { c: 0x24303a, top: 0x5c86a3, skip: '' });
    b.tube([[-0.3, 1.3, -0.4], [-0.4, 2.5, 0.2], [-0.4, 1.6, 0.9]], 0.13, 6, { c: 0xe5a020 });
    b.box(-0.4, 0.9, 0.75, 0.7, 0.6, 0.4, { c: 0x4a525a });
  },
  'block:damas'(b) { T.damas(b, 0, -0.9, PI / 2, 0xf4f4f2); },
  'block:vendorCart'(b, r) {
    b.box(0, 0.5, -0.75, 1.8, 0.7, 1.3, { c: 0x2f7fae, layer: L.WOOD, tile: 1 });
    for (const [x, z] of [[-0.75, -0.2], [0.75, -0.2], [-0.75, -1.3], [0.75, -1.3]]) { b.push(x, 0.3, z, 0, 1, 0, PI / 2); b.cyl(0, -0.05, 0, 0.3, 0.3, 0.1, 10, { c: 0x3b2a1a }); b.pop(); }
    for (let i = 0; i < 12; i++) b.ball(r.range(-0.7, 0.7), 1.3 + r.range(0, 0.2), -0.75 + r.range(-0.5, 0.5), 0.15, 0.14, 0.15, { seg: 6, rows: 4, c: r.pick([0xe23b3b, 0xf6a82c, 0x8cc63f]) });
    for (const s of [-1, 1]) b.box(s * 0.85, 1.2, -0.75, 0.06, 1.3, 0.06, { c: PAL.wood });
    b.box(0, 2.5, -0.75, 2.1, 0.08, 1.6, { c: 0xd8232a, layer: L.STRIPES, tile: 1, skip: '' });
  },
  // Aylanuvchi to'sin: markazi koordinata boshida (o'yinda past yoki baland balandlikka qo'yiladi)
  'low:rotLow'(b) {
    b.box(0, -0.16, -0.25, 2.2, 0.32, 0.18, { c: 0xffffff, layer: L.HAZARD, fit: [2.2, 0.32], skip: '' });
    zcyl(b, 0, 0, -0.25, 0.14, 0.4, 10, { c: 0x2b3138 }); for (const s of [-1, 1]) lamp(b, s * 1.05, 0, -0.14, 0xffa51f);
  },
  'high:rotHigh'(b) {
    b.box(0, -0.2, -0.25, 2.3, 0.4, 0.18, { c: 0xffffff, layer: L.HAZARD, fit: [2.3, 0.4], skip: '' });
    zcyl(b, 0, 0, -0.25, 0.15, 0.4, 10, { c: 0x2b3138 }); for (const s of [-1, 1]) lamp(b, s * 1.1, 0, -0.14);
  },
  // Yiqilgan iskala: yerda yotgan quvurlar va taxtalar
  'block:scaffold'(b) {
    for (let i = 0; i < 4; i++) b.box(-0.9 + i * 0.6, 0, -0.75, 0.1, 2.4, 0.1, { c: 0x9aa4ad });
    for (let j = 0; j < 4; j++) b.box(0, 0.2 + j * 0.7, -0.75, 2.0, 0.08, 0.08, { c: 0x9aa4ad, skip: '' });
    for (let j = 0; j < 3; j++) b.box(0, 0.55 + j * 0.7, -0.95, 2.0, 0.06, 0.4, { c: 0xc48b4c, layer: L.WOOD, tile: 1, skip: '' });
    b.tube([[-0.9, 0.2, -0.75], [0.9, 2.3, -0.75]], 0.04, 4, { c: 0x9aa4ad }); b.box(0, 2.35, -0.75, 2.1, 0.18, 0.12, { ...hz, fit: [2, 0.18], skip: '' });
  },
  // Mayatniklar: aylanish nuqtasi tepada (koordinata boshida), yuk pastda
  'block:wreckBall'(b) {
    b.tube([[0, 0, -0.75], [0, -7.1, -0.75]], 0.04, 4, { c: 0x2b3138 });
    b.ball(0, -8.1, -0.75, 0.95, 0.95, 0.95, { seg: 14, rows: 10, c: 0x2b3138, top: 0x5b646c, gloss: 0.5, metal: 0.6 });
  },
  'mid:swingSign'(b) {
    for (const s of [-1, 1]) b.tube([[s * 0.9, 0, -0.15], [s * 0.9, -1.75, -0.15]], 0.02, 4, { c: 0x2b3138 });
    b.box(0, -2.0, -0.15, 2.3, 0.34, 0.12, { c: 0x123c86, skip: '' });
    b.quad([-1.08, -1.98, -0.08], [1.08, -1.98, -0.08], [1.08, -1.7, -0.08], [-1.08, -1.7, -0.08], { ...sign('CHOYXONA') });
  },
  'high:drones'(b) {
    for (const [x, y] of [[-0.6, 1.55], [0.6, 1.75], [0, 2.3]]) {
      b.box(x - 0.18, y, -0.25, 0.36, 0.12, 0.36, { c: 0x2b3138 }); lamp(b, x, y - 0.05, -0.06, 0x35ff8a);
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) { b.box(x + dx * 0.5 - 0.03, y + 0.06, -0.25 + dz * 0.5, 0.36, 0.03, 0.03, { c: 0x4a525a, skip: '' }); b.disc(x + dx, y + 0.14, -0.25 + dz, 0.17, 10, { c: 0xdfe5e8 }); }
    }
    b.box(-1.05, 1.18, -0.25, 2.1, 0.04, 0.04, { c: 0xff3b30, glow: 0.8, skip: '' });
  },
  'block:door'(b) {
    b.box(0, 0, -0.5, 1.9, 2.6, 0.12, { c: 0xdfe5e8, skip: '' });
    b.box(0.1, 0.9, -0.43, 1.5, 1.5, 0.04, { c: 0x24303a, top: 0x5c86a3, skip: '' });
    b.box(0, 0.05, -0.43, 1.9, 0.45, 0.05, { ...hz, fit: [1.9, 0.45], skip: '' });
  },
  // ---------- O'yinchi tomon keladiganlar ----------
  'low:barrel'(b) {
    b.push(0, 0.45, -0.45, 0, 1, 0, PI / 2);
    b.lathe(0, -0.95, 0, [[0.4, 0, 0x2f6fb5], [0.45, 0.25, 0x2f6fb5], [0.46, 0.5, 0x3b7fc4], [0.46, 1.4, 0x3b7fc4], [0.45, 1.65, 0x2f6fb5], [0.4, 1.9, 0x2f6fb5]], 12, {});
    for (const y of [-0.95, 0.95]) b.disc(0, y, 0, 0.4, 12, { c: 0x23282e, down: y < 0 });
    b.lathe(0, -0.3, 0, [[0.465, 0], [0.465, 0.12]], 12, { ...hz }); b.lathe(0, 0.3, 0, [[0.465, 0], [0.465, 0.12]], 12, { ...hz }); b.pop();
  },
  'low:tyreRoll'(b) {
    b.push(0, 0.62, -0.45, 0, 1, 0, PI / 2);
    b.lathe(0, -0.42, 0, [[0.36, 0], [0.6, 0.06], [0.64, 0.2], [0.64, 0.64], [0.6, 0.78], [0.36, 0.84]], 16, { c: 0x22262a, layer: L.RIB, tile: 0.3 });
    for (const y of [-0.42, 0.42]) b.disc(0, y, 0, 0.36, 12, { c: 0x9aa4ad, down: y < 0 });
    b.pop();
  },
  'cart:flatcar'(b) {
    b.box(0, 0.62, -1.2, 2.0, 0.38, 2.4, { c: 0x4a525a, top: 0x8a7f72, topLayer: L.WOOD, topTile: 1 });
    for (const z of [-0.5, -1.9]) for (const s of [-1, 1]) { b.push(s * 0.85, 0.34, z, 0, 1, 0, PI / 2); b.cyl(0, -0.05, 0, 0.3, 0.3, 0.1, 10, { c: 0x23282e }); b.pop(); }
    b.box(0, 0.62, -0.02, 2.0, 0.38, 0.05, { ...hz, fit: [2, 0.38], skip: '' });
    for (const s of [-1, 1]) lamp(b, s * 0.8, 1.05, -0.05, 0xffa51f);
  },
  'cart:forklift'(b) {
    b.box(0, 0.3, -1.4, 1.6, 0.8, 1.6, { c: 0xf2b632 }); b.box(0, 1.1, -1.6, 1.4, 0.95, 1.1, { c: 0xf2b632 });
    for (const s of [-1, 1]) b.box(s * 0.6, 0.2, -0.4, 0.12, 2.0, 0.1, { c: 0x2b3138 });
    for (const s of [-1, 1]) b.box(s * 0.35, 0.18, 0.1, 0.14, 0.06, 1.0, { c: 0x3b4249 });
    b.box(0, 0.24, -0.1, 1.6, 0.55, 1.0, { c: 0xc4643f, layer: L.BRICK, tile: 1.5 });
    for (const z of [-0.8, -2.0]) for (const s of [-1, 1]) { b.push(s * 0.8, 0.3, z, 0, 1, 0, PI / 2); b.cyl(0, -0.08, 0, 0.3, 0.3, 0.16, 10, { c: 0x23282e }); b.pop(); }
    lamp(b, 0, 2.1, -1.6, 0xffa51f);
  },
  'block:roller'(b) {
    hcyl(b, 0, 0.6, -0.5, 0.6, 1.9, 16, { c: 0x9aa4ad, top: 0xc9d1d7, gloss: 0.6, metal: 0.6 });
    b.box(0, 0.5, -1.5, 1.8, 1.0, 1.2, { c: 0xf2b632 }); b.box(0, 1.5, -1.6, 1.4, 1.0, 0.9, { c: 0xf2b632 });
    b.box(0, 1.6, -1.13, 1.2, 0.6, 0.04, { c: 0x24303a, top: 0x5c86a3, skip: '' });
    hcyl(b, 0, 0.55, -2.2, 0.55, 1.9, 14, { c: 0x23282e }); lamp(b, 0, 2.6, -1.6, 0xffa51f);
  },
};

/** Statik qismlar: shlagbaum ustuni va chiroqlari (to'sin alohida aylanadi) */
export const DECOR = {
  'deco:crossPost'(b) {
    b.box(-0.12, 0, -0.37, 0.24, 1.6, 0.24, { c: 0xffffff, layer: L.HAZARD, fit: [0.3, 1.6] });
    b.box(-0.4, 1.6, -0.3, 0.8, 0.5, 0.12, { c: 0x2b3138 }); lamp(b, -0.2, 1.85, -0.22); lamp(b, 0.2, 1.85, -0.22);
    b.quad([-0.45, 2.15, -0.25], [0.45, 2.55, -0.25], [0.45, 2.7, -0.25], [-0.45, 2.3, -0.25], { c: 0xffffff, two: true }); b.quad([-0.45, 2.55, -0.25], [0.45, 2.15, -0.25], [0.45, 2.3, -0.25], [-0.45, 2.7, -0.25], { c: 0xd8232a, two: true });
  },
  'deco:crane'(b) {
    b.box(-0.15, 0, -0.9, 0.3, 8.4, 0.3, { c: 0xf2b632, layer: L.RIB, tile: 0.5 });
    b.box(-0.1, 8.2, -0.9, 3.6, 0.3, 0.3, { c: 0xf2b632 }); b.box(-0.6, 7.6, -1.1, 0.8, 0.6, 0.7, { c: 0x2b3138 });
  },
  'deco:geyserBase'(b) { b.cyl(0, 0, -0.75, 0.55, 0.65, 0.25, 12, { c: 0x5b646c }); b.disc(0, 0.26, -0.75, 0.4, 12, { c: 0x1d1a17 }); },
};
