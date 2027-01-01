import * as THREE from 'three';
import { Builder, mixHex } from './builder.js';
import { L } from './textures.js';

// Original qahramonlar. Hammasi bitta "skelet"dan foydalanadi, shu sabab harakatlar umumiy,
// lekin kiyim-boshi, gavdasi va buyumlari har birida o'ziga xos.
// Qahramon -z tomonga qaragan holda yasaladi (yugurish yo'nalishi).

export const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16, tail1: 17, tail2: 18, pack: 19 };
const REST = [
  ['hips', null, 0, 0.8, 0], ['spine', 'hips', 0, 0.9, 0], ['chest', 'spine', 0, 1.08, 0], ['neck', 'chest', 0, 1.3, 0], ['head', 'neck', 0, 1.37, 0],
  ['armL', 'chest', -0.2, 1.24, 0], ['foreL', 'armL', -0.215, 1.02, 0], ['handL', 'foreL', -0.22, 0.81, 0],
  ['armR', 'chest', 0.2, 1.24, 0], ['foreR', 'armR', 0.215, 1.02, 0], ['handR', 'foreR', 0.22, 0.81, 0],
  ['thighL', 'hips', -0.095, 0.79, 0], ['shinL', 'thighL', -0.1, 0.44, 0], ['footL', 'shinL', -0.1, 0.09, 0],
  ['thighR', 'hips', 0.095, 0.79, 0], ['shinR', 'thighR', 0.1, 0.44, 0], ['footR', 'shinR', 0.1, 0.09, 0],
  ['tail1', 'head', 0, 1.5, 0.15], ['tail2', 'tail1', 0, 1.26, 0.2], ['pack', 'chest', 0, 1.14, 0.15],
];

const only = (i) => [i, i, 1], mid = (i, j, w = 0.5) => [i, j, w];

// ---------- Tana qismlari ----------

function torso(b, o) {
  const { top, bottom, belt = bottom, w = 1, d = 1, belly = 0, layer = 0, rep = 1 } = o;
  const R = (y, rx, rz, bone, c, z = 0) => ({ x: 0, y, z, rx: rx * w, rz: rz * d, bone, c });
  b.loft([R(0.7, 0.12, 0.1, only(B.hips), bottom), R(0.78, 0.155, 0.12, only(B.hips), bottom), R(0.86, 0.156, 0.118, only(B.hips), bottom)], 12, { sq: 0.9 });
  b.loft([R(0.855, 0.16, 0.122, only(B.hips), belt), R(0.9, 0.16, 0.122, mid(B.hips, B.spine), belt)], 12, { sq: 0.9 });
  b.loft([
    R(0.875, 0.166, 0.126 + belly * 0.5, mid(B.hips, B.spine), top), R(0.98, 0.164, 0.122 + belly, only(B.spine), top, -belly * 0.5), R(1.08, 0.176, 0.12 + belly * 0.6, mid(B.spine, B.chest), top, -belly * 0.3),
    R(1.18, 0.194, 0.122, only(B.chest), top), R(1.26, 0.178, 0.108, only(B.chest), top), R(1.31, 0.1, 0.08, only(B.chest), top), R(1.33, 0.066, 0.064, mid(B.chest, B.neck), o.collar ?? top),
  ], 14, { sq: 0.9, layer, repU: rep, repV: rep });
  b.bone = only(B.neck); b.loft([{ x: 0, y: 1.3, rx: 0.058, bone: mid(B.chest, B.neck), c: o.skin }, { x: 0, y: 1.42, rx: 0.056, bone: only(B.neck), c: o.skin }], 8);
}

function leg(b, s, o) {
  const T = s < 0 ? B.thighL : B.thighR, S = s < 0 ? B.shinL : B.shinR, F = s < 0 ? B.footL : B.footR, x = s * 0.095, k = o.fat ?? 1;
  const R = (y, r, bone, c, z = 0) => ({ x: x + s * (0.79 - y) * 0.008, y, z, rx: r * k, bone, c });
  const up = o.pants, low = o.shorts ? o.skin : o.pants;
  b.loft([R(0.83, 0.08, only(T), up), R(0.74, 0.094, only(T), up), R(0.6, 0.086, only(T), up), ...(o.shorts ? [R(0.52, 0.094, only(T), up), R(0.519, 0.066, only(T), low)] : []),
    R(0.5, 0.072, mid(T, S, 0.8), low), R(0.44, 0.068, mid(T, S), low), R(0.38, 0.064, mid(T, S, 0.2), low), R(0.27, o.flare ? 0.074 : 0.062, only(S), low, 0.008), ...(o.sock !== undefined ? [R(0.2, o.flare ? 0.08 : 0.056, only(S), low), R(0.199, o.flare ? 0.084 : 0.053, only(S), o.sock)] : [R(0.2, 0.054, only(S), low)]), R(0.1, o.flare ? 0.086 : 0.046, only(S), o.sock ?? low)], 9);
  // Poyabzal
  b.bone = only(F); const X = x + s * 0.006;
  const dk = mixHex(o.shoe, 0x000000, 0.18), sole = o.sole ?? 0xffffff;
  b.push(X, 0, -0.042); b.loft([{ x: 0, y: 0, rx: 0.058, rz: 0.126, c: mixHex(sole, 0, 0.25) }, { x: 0, y: 0.006, rx: 0.068, rz: 0.138, c: sole }, { x: 0, y: 0.034, rx: 0.069, rz: 0.139, c: sole }, { x: 0, y: 0.04, rx: 0.05, rz: 0.115, c: sole }], 14); b.disc(0, 0.001, 0, 0.056, 8, { c: 0x555555, down: true }); b.pop();
  b.ball(X, 0.064, -0.088, 0.059, 0.05, 0.08, { seg: 10, rows: 6, c: dk, top: mixHex(o.shoe, 0xffffff, 0.12) });
  b.ball(X, 0.078, 0.0, 0.058, 0.064, 0.082, { seg: 10, rows: 6, c: dk, top: o.shoe });
  b.push(X, 0.108, -0.052, 0, 1, 0.55); for (let i = 0; i < 3; i++) b.box(0, 0, -0.034 + i * 0.024, 0.06, 0.012, 0.01, { c: o.accent ?? sole, skip: '' }); b.pop();
  if (o.accent !== undefined) for (const q of [-1, 1]) { b.push(X + q * 0.058, 0.066, -0.02, 0, 1, q * 0); b.box(0, 0, 0, 0.008, 0.02, 0.075, { c: o.accent, skip: '' }); b.pop(); }
}

function arm(b, s, o) {
  const A = s < 0 ? B.armL : B.armR, F = s < 0 ? B.foreL : B.foreR, H = s < 0 ? B.handL : B.handR, k = o.fat ?? 1;
  const R = (y, r, bone, c) => ({ x: s * (0.2 + (1.24 - y) * 0.05), y, rx: r * k, bone, c });
  const sl = o.sleeve, cut = o.short ? o.skin : sl;
  const sh = (y, r, dx) => ({ x: s * (0.19 + dx), y, rx: r * k, bone: only(A), c: sl });
  b.loft([sh(1.312, 0.012, -0.012), sh(1.303, 0.036, -0.01), sh(1.28, 0.056, -0.004), sh(1.245, 0.067, 0.002), R(1.19, 0.064, only(A), sl), R(1.13, 0.058, only(A), sl), ...(o.short ? [R(1.11, 0.062, only(A), sl), R(1.109, 0.046, only(A), cut)] : []), R(1.06, 0.05, mid(A, F, 0.8), cut), R(1.02, 0.048, mid(A, F), cut), R(0.98, 0.046, mid(A, F, 0.2), cut), R(0.88, 0.042, only(F), cut), ...(o.cuff !== undefined ? [R(0.86, 0.042, only(F), cut), R(0.859, 0.048, only(F), o.cuff)] : []), R(0.815, 0.046, only(F), o.cuff ?? cut)], 9, { layer: o.layer || 0, repV: 2 });
  b.bone = only(H); const X = s * 0.22, g = o.glove ?? o.skin;
  b.ball(X, 0.775, -0.004, 0.036 * k, 0.052 * k, 0.044 * k, { seg: 8, rows: 6, c: g }); b.ball(X - s * 0.012, 0.785, -0.042, 0.016, 0.03, 0.018, { seg: 6, rows: 4, c: g });
}

function head(b, o) {
  b.bone = only(B.head);
  const y = 1.56, sk = o.skin;
  b.ball(0, y, 0, 0.16, 0.18, 0.165, { seg: 16, rows: 11, c: mixHex(sk, 0x7a3b20, 0.05), top: sk });
  b.ball(0, y - 0.085, -0.045, 0.118, 0.088, 0.112, { seg: 14, rows: 8, c: mixHex(sk, 0x7a3b20, 0.05), top: mixHex(sk, 0x7a3b20, 0.02) });   // iyak
  for (const s of [-1, 1]) {
    b.ball(s * 0.16, y - 0.005, 0.012, 0.026, 0.042, 0.032, { seg: 7, rows: 5, c: sk });               // quloq
    b.ball(s * 0.058, y + 0.004, -0.143, 0.036, 0.044, 0.022, { seg: 10, rows: 7, c: 0xffffff });       // ko'z
    b.ball(s * 0.055, y + 0.001, -0.158, 0.021, 0.029, 0.013, { seg: 9, rows: 6, c: o.eye ?? 0x4a2a16 });
    b.ball(s * 0.054, y - 0.001, -0.166, 0.011, 0.016, 0.008, { seg: 7, rows: 5, c: 0x0c0a0a });
    b.ball(s * 0.054 + 0.008, y + 0.012, -0.172, 0.006, 0.007, 0.004, { seg: 5, rows: 4, c: 0xffffff, glow: 0.5 });
    b.push(s * 0.058, y + 0.064, -0.151, s * 0.2, 1, 0, s * (o.brow ?? -0.12)); b.box(0, 0, 0, 0.066, 0.015 * (o.browW ?? 1), 0.016, { c: o.hairC ?? 0x1c120c, skip: '' }); b.pop();
    if (o.lash) { b.push(s * 0.06, y + 0.038, -0.16, s * 0.25, 1, 0, -s * 0.12); b.box(0, 0, 0, 0.074, 0.01, 0.014, { c: 0x140c08, skip: '' }); b.pop(); }
  }
  b.ball(0, y - 0.03, -0.17, 0.021, 0.024, 0.024, { seg: 7, rows: 5, c: mixHex(sk, 0xb5583a, 0.18) });   // burun
  const m = []; for (let i = -3; i <= 3; i++) m.push([i * 0.0145, y - 0.092 + Math.abs(i) ** 1.7 * 0.0034, -0.158 + Math.abs(i) * 0.0028]);
  b.tube(m, 0.0075, 4, { c: o.lip ?? 0x9c3f35 });
  for (const s of [-1, 1]) b.ball(s * 0.092, y - 0.045, -0.128, 0.024, 0.017, 0.012, { seg: 6, rows: 4, c: mixHex(sk, 0xe8604c, 0.32) });
}

function hair(b, c, o = {}) {
  b.bone = only(B.head);
  b.ball(0, 1.588, 0.022, 0.175, 0.166, 0.172, { seg: 14, rows: 9, c: mixHex(c, 0, 0.25), top: mixHex(c, 0xffffff, 0.08), warp: o.warp });
  if (o.sides !== false) for (const s of [-1, 1]) b.ball(s * 0.148, 1.585, -0.045, 0.018, 0.055, 0.036, { seg: 7, rows: 5, c });
}

/** Do'ppi: to'rt qirrali, oq qalampir nusxali */
function doppi(b, c = 0x15151c, pat = 0xf7f3e6, band = c, y0 = 1.655) {
  b.bone = only(B.head); b.push(0, y0, 0.012, 0, 1, 0.09);
  b.loft([{ x: 0, y: 0, rx: 0.178, c: band }, { x: 0, y: 0.045, rx: 0.176, c: band }, { x: 0, y: 0.046, rx: 0.174, c }, { x: 0, y: 0.11, rx: 0.15, c }, { x: 0, y: 0.135, rx: 0.1, c }, { x: 0, y: 0.148, rx: 0.02, c }], 16, { sq: 0.82 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    b.push(Math.sin(a) * 0.158, 0.082, Math.cos(a) * 0.158, a, 1, -0.36); b.ball(0, 0, 0, 0.026, 0.032, 0.008, { seg: 7, rows: 5, c: pat }); b.ball(0.017, 0.028, 0, 0.011, 0.018, 0.007, { seg: 5, rows: 4, c: pat }); b.pop();
    b.push(0, 0.142, 0, a + Math.PI / 4); b.box(0, 0, 0.06, 0.008, 0.007, 0.115, { c: pat, skip: '' }); b.pop();
  }
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) * Math.PI / 8; b.ball(Math.sin(a) * 0.174, 0.022, Math.cos(a) * 0.174, 0.011, 0.012, 0.007, { seg: 5, rows: 3, c: pat }); }
  b.pop();
}

function backpack(b, c, c2, star = 0xffffff) {
  b.bone = only(B.chest); b.push(0, 1.12, 0.165);
  b.ball(0, 0, 0.012, 0.145, 0.17, 0.09, { seg: 12, rows: 8, c: mixHex(c, 0, 0.2), top: c }); b.ball(0, -0.06, 0.07, 0.1, 0.082, 0.05, { seg: 10, rows: 6, c: c2 });
  for (let i = 0; i < 2; i++) { b.push(0, 0.075, 0.09, 0, 1, -0.32, i * Math.PI / 4); b.box(0, -0.025, 0, 0.05, 0.05, 0.012, { c: star, skip: '' }); b.pop(); }
  b.tube([[-0.05, 0.16, 0], [0, 0.2, 0], [0.05, 0.16, 0]], 0.012, 4, { c: c2 }); b.pop();
  for (const s of [-1, 1]) b.tube([[s * 0.1, 1.29, 0.06], [s * 0.118, 1.315, -0.02], [s * 0.122, 1.24, -0.115], [s * 0.128, 1.1, -0.128], [s * 0.15, 1.0, -0.04], [s * 0.12, 0.99, 0.1]], 0.02, 4, { c: c2 });
}

// ---------- Qahramonlar ----------

const BUILD = {
  jasur(b) {
    const skin = 0xe6aa7e, c = 0x12a5a0, d = 0x233a63;
    torso(b, { top: c, bottom: d, belt: 0x0d7f7c, collar: 0xffffff, skin });
    for (const s of [-1, 1]) { leg(b, s, { pants: d, skin, shoe: 0xe23b35, accent: 0xffffff, sock: 0xf4f4f4 }); arm(b, s, { sleeve: c, cuff: 0xffffff, skin }); }
    b.bone = only(B.chest);
    b.ball(0, 1.3, 0.075, 0.125, 0.06, 0.085, { seg: 12, rows: 6, c: 0x0d7f7c, top: c });                                   // kapyushon
    b.push(0, 1.15, -0.121); for (let i = 0; i < 2; i++) { b.push(0, 0, 0, 0, 1, 0, i * Math.PI / 4); b.box(0, -0.042, 0, 0.084, 0.084, 0.012, { c: 0xffffff, skip: '' }); b.pop(); } b.ball(0, 0, -0.008, 0.024, 0.024, 0.008, { seg: 8, rows: 4, c: 0xffc233 }); b.pop();
    head(b, { skin, hairC: 0x1b120d }); hair(b, 0x1f140e); doppi(b);
    backpack(b, 0xf2a81d, 0xc9781a);
  },

  nilufar(b) {
    const skin = 0xf0bd96, pink = 0xc2185b;
    torso(b, { top: 0xffffff, layer: L.IKAT, rep: 2, bottom: pink, belt: 0xffffff, collar: 0xe2b23a, skin, w: 0.92 });
    // Atlas ko'ylak etagi
    b.loft([{ x: 0, y: 0.97, rx: 0.152, rz: 0.118, bone: only(B.spine) }, { x: 0, y: 0.84, rx: 0.176, rz: 0.142, bone: only(B.hips) }, { x: 0, y: 0.68, rx: 0.214, rz: 0.184, bone: only(B.hips) }, { x: 0, y: 0.56, rx: 0.24, rz: 0.216, bone: only(B.hips) }], 16, { layer: L.IKAT, repU: 3, repV: 1.2, c: 0xffffff });
    b.loft([{ x: 0, y: 0.57, rx: 0.236, rz: 0.212, bone: only(B.hips), c: 0xe2b23a }, { x: 0, y: 0.545, rx: 0.246, rz: 0.222, bone: only(B.hips), c: 0xe2b23a }], 16);
    for (const s of [-1, 1]) { leg(b, s, { pants: pink, skin, shoe: 0x17a9a6, accent: 0xffd25a, fat: 0.9 }); arm(b, s, { sleeve: 0xffffff, layer: L.IKAT, cuff: 0xe2b23a, skin, fat: 0.88 }); }
    head(b, { skin, lash: true, hairC: 0x1a0f0a, lip: 0xc93d4e, brow: -0.06, eye: 0x3a2412 }); hair(b, 0x1d110b);
    for (const s of [-1, 1]) { b.bone = only(B.head); b.ball(s * 0.17, 1.5, 0.006, 0.014, 0.02, 0.014, { seg: 6, rows: 4, c: 0xffc83d, glow: 0.2 }); }
    // Ikki o'rim soch
    for (const s of [-1, 1]) {
      const p = [], bones = [], r = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([s * (0.095 + 0.02 * Math.sin(t * 3)), 1.52 - t * 0.52, 0.15 + 0.05 * Math.sin(t * Math.PI)]); r.push(i === 8 ? 0.012 : 0.034 - t * 0.008 + (i % 2) * 0.007); bones.push(i < 2 ? only(B.head) : i < 5 ? mid(B.tail1, B.tail2, 1 - (i - 2) / 4) : only(B.tail2)); }
      b.tube(p, r, 7, { c: 0x1d110b, bones }); b.bone = only(B.tail2); b.ball(p[7][0], p[7][1], p[7][2], 0.034, 0.026, 0.034, { seg: 7, rows: 4, c: 0xe5322d });
    }
    doppi(b, 0xb3202c, 0xffd25a, 0x7d1420);
  },

  sardor(b) {
    const skin = 0xd89a6c, c = 0x2168c9, w = 0xffffff;
    torso(b, { top: c, bottom: w, belt: w, collar: w, skin });
    b.bone = only(B.chest);
    b.loft([{ x: 0, y: 1.08, rx: 0.18, rz: 0.124, bone: mid(B.spine, B.chest), c: w }, { x: 0, y: 1.135, rx: 0.192, rz: 0.126, bone: only(B.chest), c: w }], 14, { sq: 0.9 });
    b.loft([{ x: 0, y: 1.05, rx: 0.178, rz: 0.124, bone: mid(B.spine, B.chest), c: 0x2fae5a }, { x: 0, y: 1.08, rx: 0.181, rz: 0.125, bone: mid(B.spine, B.chest), c: 0x2fae5a }], 14, { sq: 0.9 });
    b.bone = only(B.chest); b.push(0, 1.2, 0.124, 0, 1, 0.05); b.box(-0.04, -0.06, 0, 0.022, 0.12, 0.01, { c: w, skip: '' }); for (const [x, y, q, h] of [[0.04, -0.06, 0.07, 0.022], [0.04, 0.038, 0.07, 0.022], [0.016, -0.06, 0.022, 0.12], [0.064, -0.06, 0.022, 0.12]]) b.box(x, y, 0, q, h, 0.01, { c: w, skip: '' }); b.pop();
    for (const s of [-1, 1]) { leg(b, s, { pants: w, shorts: true, skin, shoe: 0xffc52e, sole: 0x1c1c22, sock: c, accent: 0x1c1c22, fat: 1.04 }); arm(b, s, { sleeve: c, short: true, skin, cuff: 0x2fae5a }); }
    head(b, { skin, hairC: 0x140d09, brow: -0.2, browW: 1.2 });
    hair(b, 0x171009, { warp: (x, y, z) => 1 + 0.1 * Math.max(0, y) * (1 + Math.sin(x * 14) * Math.cos(z * 13)) });
    b.bone = only(B.head); b.push(0, 1.625, 0.008, 0, 1, 0.07); b.loft([{ x: 0, y: 0, rx: 0.177, rz: 0.178, c: 0xe5322d }, { x: 0, y: 0.036, rx: 0.177, rz: 0.178, c: 0xe5322d }], 16); b.pop();
    b.bone = only(B.head); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; b.push(Math.sin(a) * 0.07, 1.72, -0.03 + Math.cos(a) * 0.02, 0, 1, -0.35, -a * 0.7); b.lathe(0, 0, 0, [[0.045, 0], [0.03, 0.05], [0.004, 0.1]], 6, { c: 0x171009 }); b.pop(); }
  },

  polvon(b) {
    const skin = 0xdba277, chap = 0x7a1f3d, w = 1.24;
    torso(b, { top: 0xf5efe0, bottom: 0x2a2f45, belt: 0xd3222a, skin, w, d: 1.24, belly: 0.03 });
    // Zarhal chetli ochiq chopon
    b.loft([{ x: 0, y: 1.31, z: 0.012, rx: 0.15, rz: 0.115, bone: only(B.chest) }, { x: 0, y: 1.2, z: 0.022, rx: 0.256, rz: 0.158, bone: only(B.chest) }, { x: 0, y: 1.04, z: 0.026, rx: 0.236, rz: 0.166, bone: only(B.spine) }, { x: 0, y: 0.86, z: 0.02, rx: 0.232, rz: 0.17, bone: only(B.hips) }, { x: 0, y: 0.62, z: 0.02, rx: 0.262, rz: 0.2, bone: only(B.hips) }], 18, { c: chap, sq: 0.9, open: 0.6 });
    b.loft([{ x: 0, y: 1.0, rx: 0.226, rz: 0.178, bone: only(B.spine), c: 0xd3222a }, { x: 0, y: 0.9, rx: 0.228, rz: 0.182, bone: mid(B.hips, B.spine), c: 0xd3222a }], 16, { sq: 0.9 });
    b.bone = mid(B.hips, B.spine); b.box(0.05, 0.74, -0.185, 0.06, 0.22, 0.02, { c: 0xd3222a, skip: '' }); b.box(-0.02, 0.78, -0.187, 0.05, 0.18, 0.02, { c: 0xb51a22, skip: '' }); b.ball(0.015, 0.95, -0.185, 0.045, 0.036, 0.024, { seg: 7, rows: 5, c: 0xe5444c });
    for (const s of [-1, 1]) {
      b.bone = only(B.chest); b.tube([[s * 0.07, 1.31, -0.075], [s * 0.115, 1.2, -0.142], [s * 0.125, 1.05, -0.158], [s * 0.13, 0.99, -0.156]], 0.02, 5, { c: 0xe7b93f });
      leg(b, s, { pants: 0x2a2f45, skin, shoe: 0x5a3418, sole: 0x2a180c, sock: 0x5a3418, fat: 1.2 }); b.push(s * 0.045, 0, 0); arm(b, s, { sleeve: chap, cuff: 0xe7b93f, skin, fat: 1.28 }); b.pop();
    }
    b.bone = only(B.chest); b.push(0, 1.12, 0.186, 0, 1, 0.06); for (let i = 0; i < 2; i++) { b.push(0, 0, 0, 0, 1, 0, i * Math.PI / 4); b.box(0, -0.065, 0, 0.13, 0.13, 0.01, { c: 0xe7b93f, skip: '' }); b.pop(); } b.ball(0, 0, 0.006, 0.036, 0.036, 0.01, { seg: 8, rows: 4, c: 0x17a9a6 }); b.pop();
    head(b, { skin, hairC: 0x15100c, brow: -0.16, browW: 1.7 }); hair(b, 0x15100c);
    b.bone = only(B.head); for (const s of [-1, 1]) b.tube([[0, 1.497, -0.18], [s * 0.035, 1.492, -0.18], [s * 0.074, 1.483, -0.163], [s * 0.1, 1.505, -0.14]], [0.018, 0.02, 0.015, 0.005], 6, { c: 0x15100c });
    doppi(b, 0x15151c, 0xffffff, 0x15151c);
  },

  zuhra(b) {
    const skin = 0xefb991, w = 0xf3f5f7, c = 0x2c7be0;
    torso(b, { top: w, bottom: w, belt: c, collar: c, skin, w: 1.08, d: 1.12 });
    for (const s of [-1, 1]) { leg(b, s, { pants: w, skin, shoe: c, sole: 0x22303f, sock: 0xffb52e, flare: true, fat: 1.12 }); arm(b, s, { sleeve: w, cuff: 0xffb52e, glove: c, skin, fat: 1.16 }); }
    b.bone = only(B.chest); b.box(0, 1.08, -0.142, 0.15, 0.1, 0.03, { c: 0x22303f, skip: '' }); for (let i = 0; i < 3; i++) b.ball(-0.045 + i * 0.045, 1.13, -0.16, 0.014, 0.014, 0.008, { seg: 7, rows: 4, c: [0xff5a4a, 0xffd23f, 0x4ae08a][i], glow: 1 });
    for (const s of [-1, 1]) { b.tube([[s * 0.06, 1.1, -0.15], [s * 0.15, 1.0, -0.13], [s * 0.175, 1.05, 0.06], [s * 0.1, 1.14, 0.16]], 0.014, 5, { c: 0x9fb2c4 }); }
    b.push(0, 1.12, 0.19); b.box(0, -0.18, 0, 0.27, 0.34, 0.12, { c: 0xdde4ea, top: 0xffffff, skip: '' }); b.box(0, -0.02, 0.062, 0.18, 0.12, 0.02, { c, skip: '' }); for (const s of [-1, 1]) b.lathe(s * 0.09, -0.24, 0.05, [[0.035, 0], [0.045, 0.06], [0.045, 0.28], [0.02, 0.33]], 8, { c: 0xffb52e }); b.pop();
    head(b, { skin, lash: true, hairC: 0x3a2114, lip: 0xc14a50, eye: 0x2f5f8f }); hair(b, 0x4a2a18, { sides: true });
    // Ochiq dubulg'a
    b.bone = only(B.head);
    const shell = []; for (let i = 0; i <= 9; i++) { const a = -0.55 + i / 9 * 2.1; shell.push([Math.cos(a) * 0.245, Math.sin(a) * 0.245]); }
    b.lathe(0, 1.575, 0.012, shell, 16, { c: w, arc: [-2.15, 2.15] });
    b.lathe(0, 1.575, 0.012, shell.map(([r, h]) => [r * 0.95, h * 0.95]).reverse(), 16, { c: 0xb9c6d2, arc: [-2.15, 2.15] });
    b.push(0, 1.575, 0.012); for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 8; i++) { const a = -0.55 + i / 8 * 2.05; p.push([s * Math.sin(2.15) * Math.cos(a) * 0.24, Math.sin(a) * 0.24, Math.cos(2.15) * Math.cos(a) * 0.24]); } b.tube(p, 0.018, 6, { c: 0xffb52e }); b.ball(s * 0.232, 0, 0.02, 0.03, 0.055, 0.055, { seg: 8, rows: 5, c }); } b.pop();
    b.loft([{ x: 0, y: 1.415, rx: 0.17, bone: only(B.head), c }, { x: 0, y: 1.45, rx: 0.195, bone: only(B.head), c }], 16);
  },

  temirjon(b) {
    const m = 0x2f8fa3, d = 0x1b3550, g = 0xe9b440, skin = 0x9fb4c0;
    torso(b, { top: 0xffffff, layer: L.STAR, rep: 1.5, bottom: d, belt: g, collar: g, skin: 0x4a5a66, w: 1.1, d: 1.1 });
    for (const s of [-1, 1]) {
      leg(b, s, { pants: d, skin, shoe: m, sole: g, sock: 0xcfd8dd, fat: 0.96 }); arm(b, s, { sleeve: 0xb9c7cf, cuff: g, glove: m, skin, fat: 0.94 });
      b.bone = only(s < 0 ? B.armL : B.armR); b.ball(s * 0.215, 1.25, 0, 0.092, 0.085, 0.095, { seg: 10, rows: 7, c: 0x1f6f84, top: m }); b.lathe(s * 0.215, 1.21, 0, [[0.094, 0], [0.096, 0.02]], 12, { c: g });
      b.bone = only(s < 0 ? B.shinL : B.shinR); b.ball(s * 0.099, 0.44, -0.03, 0.062, 0.062, 0.052, { seg: 8, rows: 6, c: g });
    }
    b.bone = only(B.chest); b.push(0, 1.15, -0.135); b.ball(0, 0, 0, 0.055, 0.055, 0.02, { seg: 12, rows: 6, c: g }); b.ball(0, 0, -0.012, 0.038, 0.038, 0.016, { seg: 10, rows: 6, c: 0x7df9ff, glow: 1 }); b.pop();
    b.push(0, 1.12, 0.17); b.box(0, -0.14, 0, 0.2, 0.26, 0.1, { c: d, top: m, skip: '' }); for (const s of [-1, 1]) b.cyl(s * 0.055, -0.1, 0.055, 0.026, 0.026, 0.18, 8, { c: g, top: 0x7df9ff }); b.pop();
    b.bone = only(B.head); const y = 1.56;
    b.loft([{ x: 0, y: y - 0.16, rx: 0.12, c: 0xcfd8dd }, { x: 0, y: y - 0.13, rx: 0.16, c: 0xcfd8dd }, { x: 0, y: y + 0.06, rx: 0.175, c: 0xe6ecef }, { x: 0, y: y + 0.12, rx: 0.165, c: 0xe6ecef }], 16, { sq: 0.72 });
    b.push(0, y - 0.005, -0.146, 0, 1); b.box(0, -0.055, 0, 0.27, 0.12, 0.05, { c: 0x12202c, skip: '' });
    for (const s of [-1, 1]) { b.ball(s * 0.062, 0.006, -0.026, 0.034, 0.036, 0.012, { seg: 10, rows: 6, c: 0x7df9ff, glow: 1 }); b.ball(s * 0.062, 0.006, -0.036, 0.013, 0.016, 0.006, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); } b.pop();
    for (let i = -2; i <= 2; i++) b.box(i * 0.026, y - 0.118, -0.156, 0.014, 0.036, 0.02, { c: 0x4a5a66, skip: '' });
    for (const s of [-1, 1]) { b.push(s * 0.172, y - 0.01, 0, 0, 1, 0, -s * Math.PI / 2); b.cyl(0, 0, 0, 0.05, 0.042, 0.045, 10, { c: g, top: m }); b.pop(); }
    // Gumbazsimon bosh va antenna
    const pts = []; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; pts.push([Math.max(0.01, 0.166 * Math.cos(a)), 0.15 * Math.sin(a)]); } b.lathe(0, y + 0.12, 0, pts, 18, { c: 0x17a9a6, ribs: 14, ribAmp: 0.03 });
    b.lathe(0, y + 0.1, 0, [[0.172, 0], [0.174, 0.035]], 18, { c: g }); b.cyl(0, y + 0.26, 0, 0.012, 0.008, 0.08, 6, { c: g }); b.ball(0, y + 0.35, 0, 0.024, 0.024, 0.024, { seg: 8, rows: 5, c: 0xff5a4a, glow: 1 });
  },
};

// ---------- Premium qahramonlar (PREMIUM SHOP) ----------
Object.assign(BUILD, {
  /** Nurbek — kosmik ritsar: yulduzli to'q ko'k zirh, nur sochadigan yadro, yelka sovutlari, tojli ochiq dubulg'a, kalta plash */
  nurbek(b) {
    const skin = 0xd9a27a, a = 0x1d2552, a2 = 0x121735, g = 0xf0c65a, glow = 0x6ff4ff;
    torso(b, { top: a, layer: L.STAR, rep: 1.2, bottom: a2, belt: g, collar: g, skin, w: 1.12, d: 1.12 });
    for (const s of [-1, 1]) {
      leg(b, s, { pants: a2, skin, shoe: 0x2a3570, sole: g, sock: g, fat: 1.05 }); arm(b, s, { sleeve: a, cuff: g, glove: 0x2a3570, skin, fat: 1.04 });
      // yelka sovuti: uch qavatli plastinka va nurli chiziq
      b.bone = only(s < 0 ? B.armL : B.armR);
      for (let i = 0; i < 3; i++) b.ball(s * (0.2 + i * 0.012), 1.27 - i * 0.045, 0, 0.1 - i * 0.012, 0.05, 0.1 - i * 0.01, { seg: 12, rows: 6, c: i === 0 ? 0x2b3a86 : a, top: i === 0 ? g : 0x34449a });
      b.lathe(s * 0.205, 1.235, 0, [[0.092, 0], [0.094, 0.012]], 14, { c: glow, glow: 1 });
      b.bone = only(s < 0 ? B.shinL : B.shinR); b.ball(s * 0.1, 0.45, -0.035, 0.06, 0.07, 0.05, { seg: 8, rows: 6, c: g, top: 0xfff0b0 });
      b.bone = only(s < 0 ? B.foreL : B.foreR); b.lathe(s * 0.218, 0.9, 0, [[0.052, 0], [0.056, 0.05], [0.05, 0.1]], 10, { c: 0x2b3a86, top: g });
    }
    b.bone = only(B.chest); b.push(0, 1.14, -0.14);
    for (let i = 0; i < 4; i++) { b.push(0, 0, 0, 0, 0, 1, i * Math.PI / 4); b.box(0, 0, 0, 0.13, 0.022, 0.018, { c: g, skip: '' }); b.pop(); }
    b.ball(0, 0, -0.012, 0.045, 0.045, 0.02, { seg: 12, rows: 6, c: glow, glow: 1 }); b.pop();
    // kalta plash (yelkadan belgacha)
    b.loft([{ x: 0, y: 1.3, z: 0.075, rx: 0.17, rz: 0.06, bone: only(B.chest), c: 0x5b1a8f }, { x: 0, y: 1.1, z: 0.13, rx: 0.2, rz: 0.06, bone: only(B.chest), c: 0x4a1475 }, { x: 0, y: 0.88, z: 0.16, rx: 0.2, rz: 0.05, bone: only(B.spine), c: 0x3a0f5c }], 14, { open: 0.5, sq: 0.9 });
    head(b, { skin, hairC: 0x120c09, brow: -0.1, eye: 0x2b2250 }); hair(b, 0x120c09, { sides: false });
    // ochiq dubulg'a: qirrali qobiq, peshona toji va nurli tepa tarog'i
    b.bone = only(B.head); const y = 1.575, shell = [];
    for (let i = 0; i <= 9; i++) { const t = -0.5 + i / 9 * 2.05; shell.push([Math.cos(t) * 0.235, Math.sin(t) * 0.235]); }
    b.lathe(0, y, 0.01, shell, 10, { c: 0x2b3a86, arc: [-2.3, 2.3], top: 0x3d50b0 });
    b.loft([{ x: 0, y: y + 0.06, z: 0.01, rx: 0.236, rz: 0.238, c: g }, { x: 0, y: y + 0.085, z: 0.01, rx: 0.232, rz: 0.234, c: g }], 18, { open: 0.33 });
    for (let i = -2; i <= 2; i++) { b.push(i * 0.07, y + 0.13, -0.19 + Math.abs(i) * 0.03, 0, 1, 0.25 * Math.abs(i) * 0, 0); b.lathe(0, 0, 0, [[0.022, 0], [0.012, 0.05 + (2 - Math.abs(i)) * 0.03], [0.002, 0.09 + (2 - Math.abs(i)) * 0.035]], 5, { c: i === 0 ? glow : g, glow: i === 0 ? 1 : 0 }); b.pop(); }
    const crest = []; for (let i = 0; i <= 8; i++) { const t = i / 8; crest.push([0, y + 0.22 + Math.sin(t * Math.PI) * 0.05, -0.12 + t * 0.36]); }
    b.tube(crest, [0.012, 0.03, 0.036, 0.034, 0.03, 0.026, 0.02, 0.014, 0.006], 6, { c: glow, glow: 0.8 });
  },

  /** Oyqiz — yulduz malikasi: oy nuridek libos (kengayuvchi etak), yarim oy tojli, uzun sochli, yulduzli belbog' */
  oyqiz(b) {
    const skin = 0xf1c4a0, w = 0xeef0ff, v = 0x6b4fd8, v2 = 0x3c2a8f, gold = 0xffd86a, glow = 0xbfe8ff;
    torso(b, { top: w, layer: L.STAR, rep: 1.4, bottom: v2, belt: gold, collar: gold, skin, w: 0.92 });
    b.loft([{ x: 0, y: 0.97, rx: 0.152, rz: 0.118, bone: only(B.spine), c: w }, { x: 0, y: 0.84, rx: 0.19, rz: 0.15, bone: only(B.hips), c: 0xd8dcff }, { x: 0, y: 0.66, rx: 0.25, rz: 0.21, bone: only(B.hips), c: 0xa99af0 }, { x: 0, y: 0.5, rx: 0.3, rz: 0.26, bone: only(B.hips), c: v }], 18, { layer: L.STAR, repU: 3, repV: 1.2 });
    b.loft([{ x: 0, y: 0.505, rx: 0.298, rz: 0.258, bone: only(B.hips), c: gold }, { x: 0, y: 0.48, rx: 0.306, rz: 0.266, bone: only(B.hips), c: gold }], 18);
    for (const s of [-1, 1]) { leg(b, s, { pants: v2, skin, shoe: 0xd6d9ff, sole: gold, accent: gold, fat: 0.88 }); arm(b, s, { sleeve: w, layer: L.STAR, cuff: gold, skin, fat: 0.86 }); }
    // yulduzli belbog' va ko'krakdagi nurli yulduz
    b.bone = only(B.spine); for (let i = 0; i < 5; i++) { const t = -0.9 + i * 0.45; b.ball(Math.sin(t) * 0.16, 0.98, -Math.cos(t) * 0.125, 0.013, 0.013, 0.009, { seg: 6, rows: 4, c: gold, glow: 0.6 }); }
    b.bone = only(B.chest); b.push(0, 1.17, -0.128);
    for (let i = 0; i < 5; i++) { b.push(0, 0, 0, 0, 0, 1, i * Math.PI * 2 / 5); b.lathe(0, 0, 0, [[0.016, 0], [0.002, 0.05]], 4, { c: glow, glow: 1 }); b.pop(); } b.pop();
    head(b, { skin, lash: true, hairC: 0x1c1430, lip: 0xc24f73, brow: -0.05, eye: 0x4b3a9a }); hair(b, 0x2a1d4a);
    // uzun to'lqinli soch (orqaga tushadi)
    for (const s of [-1, 0, 1]) {
      const p = [], bones = [], r = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([s * 0.07 + s * 0.02 * Math.sin(t * 4), 1.55 - t * 0.5, 0.13 + 0.06 * Math.sin(t * Math.PI)]); r.push(0.05 - t * 0.03); bones.push(i < 2 ? only(B.head) : i < 5 ? mid(B.tail1, B.tail2, 1 - (i - 2) / 4) : only(B.tail2)); }
      b.tube(p, r, 8, { c: s === 0 ? 0x2a1d4a : 0x35265c, bones });
    }
    // yarim oy toji
    b.bone = only(B.head); b.loft([{ x: 0, y: 1.69, z: 0.0, rx: 0.15, rz: 0.15, c: gold }, { x: 0, y: 1.705, z: 0.0, rx: 0.148, rz: 0.148, c: gold }], 18);
    const moon = []; for (let i = 0; i <= 10; i++) { const a = -1.9 + i / 10 * 3.8; moon.push([Math.sin(a) * 0.075, 1.78 + Math.cos(a) * 0.075, -0.12]); }
    b.tube(moon, moon.map((_, i) => 0.006 + 0.016 * Math.sin(i / 10 * Math.PI)), 6, { c: glow, glow: 1 });
    b.ball(0, 1.78, -0.125, 0.018, 0.018, 0.012, { seg: 8, rows: 5, c: gold, glow: 0.8 });
  },
});

const geoCache = new Map();
export function heroGeometry(id) {
  if (!geoCache.has(id)) { const b = new Builder(true); BUILD[id](b); geoCache.set(id, b.build()); }
  return geoCache.get(id);
}

/** Skelet: suyaklar daraxti */
export function makeSkeleton() {
  const bones = [], pos = {};
  for (const [name, parent, x, y, z] of REST) {
    const k = new THREE.Bone(); k.name = name; pos[name] = [x, y, z];
    const p = parent ? pos[parent] : [0, 0, 0];
    k.position.set(x - p[0], y - p[1], z - p[2]);
    if (parent) bones[B[parent]].add(k);
    bones.push(k);
  }
  return bones;
}
