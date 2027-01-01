import { CHUNK, LANE_X, PI, hcyl, ring, wideOf, spanOf, SPAN, ramp, carSpan, roundProfile } from '../kit.js';

// KELAJAK SHAHRI — neon binolar, uchuvchi mashinalar, futuristik metro, yorqin reklama ekranlari, robotlar.
// Tungi shahar: yo'l osma magnit yo'l ustida, pastda chiroqlar dengizi.

const C = { dark: 0x12101e, dark2: 0x1e1a30, metal: 0x4a4a66, pink: 0xff3fd0, cyan: 0x3ff2ff, violet: 0x8a5cff, yellow: 0xffd23a, white: 0xeef0ff, glass: 0x2a3a6a };
const NEON = [C.pink, C.cyan, C.violet, C.yellow];

// ---------- Yo'l: qora yaltiroq osma yo'l, neon chiziqlar ----------
function track(b, r, far) {
  b.box(0, -0.5, -CHUNK / 2, 9.2, 0.4, CHUNK, { c: C.dark, top: 0x1a1828, skip: '', gloss: 0.9, metal: 0.4 });
  for (const X of LANE_X) {
    b.box(X, -0.1, -CHUNK / 2, 2.2, 0.02, CHUNK, { c: 0x181626, gloss: 1, skip: 'b' });
    for (const s of [-1, 1]) b.box(X + s * 1.15, -0.09, -CHUNK / 2, 0.07, 0.03, CHUNK, { c: s < 0 ? C.cyan : C.pink, glow: 1, skip: 'b' });
    if (!far) for (let t = 2; t < CHUNK; t += 5) b.box(X, -0.09, -t, 0.9, 0.02, 0.12, { c: C.violet, glow: 0.7, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.45, -0.3, -CHUNK / 2, 0.3, 0.9, CHUNK, { c: C.dark2, gloss: 0.8, skip: 'b' }); b.box(s * 4.45, 0.6, -CHUNK / 2, 0.34, 0.06, CHUNK, { c: C.cyan, glow: 1, skip: '' }); }
  if (far) return;
  for (const z of [-10, -30]) { b.box(0, -14, z, 2.2, 13.6, 2.2, { c: C.dark2, gloss: 0.6 }); b.box(0, -6, z, 2.3, 0.3, 2.3, { c: C.pink, glow: 1, skip: '' }); }
}

// ---------- Manzara ----------
/** Neon osmono'par: qora shisha, derazalar to'ri nurli chiziqlar bilan, tepasida antenna */
function tower(b, r, x, z, w, h, d = w) {
  const y0 = -40, col = r.pick(NEON);
  b.box(x, y0, z, w, h - y0, d, { c: C.glass, top: C.dark2, gloss: 1, metal: 0.4 });
  for (let y = y0 + 6; y < h; y += r.range(2.5, 4.5)) if (r.chance(0.55)) b.box(x, y, z, w + 0.06, 0.12, d + 0.06, { c: r.chance(0.7) ? col : r.pick(NEON), glow: 1, skip: '' });
  for (const s of [-1, 1]) b.box(x + s * (w / 2 + 0.02), y0, z + d / 2, 0.15, h - y0, 0.15, { c: col, glow: 0.8, skip: '' });
  b.box(x, h, z, w * 0.6, 2, d * 0.6, { c: C.dark2 }); b.cyl(x, h + 2, z, 0.12, 0.04, 8, 5, { c: C.metal }); b.ball(x, h + 10, z, 0.3, 0.3, 0.3, { seg: 6, rows: 4, c: 0xff4040, glow: 1 });
}
/** Reklama ekrani: katta nurli panel, ichida rangli shakllar */
function billboard(b, r, x, y, z, w, h, s) {
  b.box(x, y, z, 0.3, h + 0.4, w + 0.4, { c: C.dark2 });
  const c1 = r.pick(NEON), c2 = r.pick(NEON), fx = x - s * 0.17;
  b.box(fx, y + 0.2, z, 0.04, h, w, { c: mixColor(c1), glow: 0.8, skip: '' });
  for (let i = 0; i < 3; i++) b.box(fx - s * 0.02, y + 0.5 + i * h * 0.28, z + r.range(-w * 0.3, w * 0.3), 0.03, h * 0.16, w * r.range(0.2, 0.5), { c: c2, glow: 1, skip: '' });
  b.ball(fx - s * 0.03, y + h * 0.65, z - w * 0.25, 0.02, h * 0.18, h * 0.18, { seg: 10, rows: 6, c: 0xffffff, glow: 1 });
}
const mixColor = (c) => ((c & 0xfefefe) >> 1) + 0x101020;
function skybridge(b, y, z) { b.box(0, y, z, 30, 1.6, 3, { c: C.glass, top: C.dark2, gloss: 1 }); b.box(0, y - 0.05, z, 30.1, 0.12, 3.1, { c: C.cyan, glow: 1, skip: '' }); b.box(0, y + 1.6, z, 30.1, 0.1, 3.1, { c: C.pink, glow: 1, skip: '' }); }
function robot(b, x, z, ry) { b.push(x, 0.6, z, ry); b.box(0, 0.8, 0, 0.6, 0.8, 0.4, { c: C.white, gloss: 0.6 }); b.ball(0, 1.85, 0, 0.26, 0.24, 0.24, { seg: 10, rows: 6, c: C.white, gloss: 0.7 }); b.box(0, 1.85, 0.2, 0.34, 0.08, 0.04, { c: C.cyan, glow: 1, skip: '' }); for (const s of [-1, 1]) { b.box(s * 0.18, 0, 0, 0.16, 0.8, 0.18, { c: C.metal }); b.box(s * 0.4, 0.9, 0, 0.14, 0.6, 0.14, { c: C.metal }); } b.pop(); }
function platform(b, s, z0, len) { b.box(s * 7.2, 0.3, z0 - len / 2, 4.2, 0.3, len, { c: C.dark2, top: 0x2a2640, gloss: 0.7 }); b.box(s * 5.2, 0.6, z0 - len / 2, 0.08, 0.04, len, { c: C.yellow, glow: 1, skip: '' }); }

const A = [
  function* (b, r) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) tower(b, r, s * r.range(12, 30), -r.range(4, 36), r.range(6, 10), r.range(20, 60)); yield; billboard(b, r, 9.5, 4, -20, 10, 5.5, 1); yield; },
  function* (b, r) { for (const s of [-1, 1]) for (let i = 0; i < 2; i++) tower(b, r, s * r.range(14, 40), -r.range(4, 36), r.range(8, 14), r.range(30, 80)); yield; billboard(b, r, -9.5, 6, -14, 12, 6, -1); billboard(b, r, 9.5, 3, -32, 8, 4, 1); yield; },
];
const B = [
  function* (b, r) {          // baland platformali bekat, robotlar
    for (const s of [-1, 1]) { platform(b, s, -2, 36); for (let z = -4; z > -38; z -= 8) { b.cyl(s * 8.6, 0.6, z, 0.18, 0.18, 5, 6, { c: C.metal }); b.box(s * 8.6, 5.6, z, 0.4, 0.1, 3, { c: C.cyan, glow: 1, skip: '' }); } }
    b.box(0, 6.2, -20, 20, 0.3, 36, { c: C.dark2, skip: '', gloss: 0.5 }); yield;
    robot(b, -7.5, -10, 0.4); robot(b, 7.2, -22, -0.6); robot(b, -8, -30, 1.2); yield;
    billboard(b, r, 8.9, 1.2, -16, 6, 3.2, 1); yield;
  },
  function* (b, r) { for (const s of [-1, 1]) tower(b, r, s * 18, -20, 12, 90); yield; skybridge(b, 14, -12); skybridge(b, 24, -30); yield; },
];
const Cc = [
  function* (b, r) {          // mega minora halqalari
    for (const s of [-1, 1]) { b.cyl(s * 34, -40, -20, 6, 4, 110, 12, { c: C.glass, gloss: 1, metal: 0.4 }); for (let y = 0; y < 60; y += 12) ring(b, s * 34, y, -20, 7.5, 0.35, { c: r.pick(NEON), glow: 1 }, 'y', 24); }
    yield; for (let i = 0; i < 4; i++) tower(b, r, (i % 2 ? 1 : -1) * r.range(12, 20), -5 - i * 9, r.range(5, 7), r.range(14, 34)); yield;
  },
  function* (b, r) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) tower(b, r, s * r.range(12, 50), -r.range(2, 38), r.range(5, 9), r.range(10, 50)); yield; billboard(b, r, -9.5, 2, -24, 14, 7, -1); yield; },
];
/** Futuristik metro: shisha quvur, neon halqalar */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 4) {
      const pts = []; for (let i = 0; i <= 16; i++) { const a = -0.15 + (PI + 0.3) * i / 16; pts.push([Math.cos(a) * 8, 1 + Math.sin(a) * 8.5, -t]); }
      b.tube(pts, 0.18, 4, { c: t % 8 < 4 ? C.pink : C.cyan, glow: 1 });
    }
    yield;
    for (const a of [0.2, 0.6, 1.0, 1.4, 1.8, 2.2, 2.6, 2.95]) b.box(Math.cos(a) * 8.15, 1 + Math.sin(a) * 8.65, -CHUNK / 2, 0.06, 0.6, CHUNK, { c: C.glass, gloss: 1, skip: '' });
    for (const s of [-1, 1]) { platform(b, s, 0, CHUNK); billboard(b, r, s * 7.6, 2.5, -20, 6, 2.6, s); }
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:kBarrier'] = (b) => { for (const s of [-1, 1]) b.box(s * 0.92, 0, -0.25, 0.22, 0.95, 0.34, { c: C.dark2, gloss: 0.8 }); b.box(0, 0.25, -0.25, 1.7, 0.55, 0.14, { c: C.dark, gloss: 0.9 }); for (let i = 0; i < 6; i++) b.box(-0.7 + i * 0.28, 0.3, -0.17, 0.16, 0.45, 0.02, { c: i % 2 ? C.pink : C.cyan, glow: 1, skip: '' }); b.box(0, 0.9, -0.25, 1.9, 0.05, 0.36, { c: C.yellow, glow: 1, skip: '' }); };
M['low:kBot'] = (b) => { b.box(0, 0.1, -0.25, 1.2, 0.5, 0.45, { c: C.white, gloss: 0.6 }); b.ball(0, 0.75, -0.25, 0.3, 0.2, 0.25, { seg: 10, rows: 5, c: C.white, gloss: 0.7 }); b.box(0, 0.75, -0.02, 0.4, 0.08, 0.02, { c: C.cyan, glow: 1, skip: '' }); for (const s of [-1, 1]) { b.push(s * 0.62, 0.15, -0.25, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.16, 0.16, 0.08, 10, { c: C.dark2, top: C.pink, topGlow: 0.6 }); b.pop(); b.box(s * 0.75, 0.4, -0.25, 0.5, 0.1, 0.1, { c: C.metal }); } };
const holo = (b, w) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.15), 0, -0.25, 0.3, 3.2, 0.4, { c: C.dark2, gloss: 0.8 }); b.box(s * (w / 2 - 0.15), 0.3, -0.04, 0.06, 2.8, 0.02, { c: C.cyan, glow: 1, skip: '' }); }
  b.box(0, 1.3, -0.25, w - 0.35, 1.55, 0.03, { c: 0x6a2a9a, glow: 0.35, skip: '' });
  for (let i = 0; i < 4; i++) b.box(0, 1.45 + i * 0.36, -0.23, w - 0.5, 0.05, 0.02, { c: C.pink, glow: 1, skip: '' });
  b.box(0, 2.9, -0.25, w, 0.3, 0.42, { c: C.dark2 }); b.box(0, 2.9, -0.03, w - 0.2, 0.08, 0.02, { c: C.yellow, glow: 1, skip: '' });
};
M['high:kHolo'] = spanOf(holo, SPAN.high); M['wideHigh:kHoloW'] = spanOf(holo, SPAN.wideHigh); M['gantry:kGantry'] = spanOf(holo, SPAN.gantry);
M['wideLow:kBarrierW'] = wideOf(M['low:kBarrier']);
M['mid:kLaser'] = (b) => { b.box(0, 1.13, -0.15, 2.2, 0.08, 0.08, { c: 0xff2040, glow: 1, skip: '' }); b.box(0, 1.25, -0.15, 2.2, 0.05, 0.05, { c: 0xff2040, glow: 1, skip: '' }); for (const s of [-1, 1]) { b.box(s * 1.16, 0, -0.15, 0.2, 1.45, 0.24, { c: C.dark2, gloss: 0.8 }); b.ball(s * 1.16, 1.2, -0.02, 0.07, 0.07, 0.03, { seg: 6, rows: 4, c: 0xff2040, glow: 1 }); } };
M['block:kServer'] = (b, r) => { b.box(0, 0, -0.75, 1.8, 2.55, 1.3, { c: C.dark, gloss: 0.9 }); for (let y = 0.3; y < 2.4; y += 0.24) { b.box(0, y, -0.09, 1.5, 0.04, 0.02, { c: C.metal, skip: '' }); for (let i = 0; i < 6; i++) if (r.chance(0.6)) b.box(-0.6 + i * 0.24, y + 0.08, -0.09, 0.05, 0.05, 0.02, { c: r.pick(NEON), glow: 1, skip: '' }); } };
M['block:kCrate'] = (b) => { b.box(0, 0, -0.75, 1.9, 1.9, 1.45, { c: C.dark2, gloss: 0.6 }); for (const y of [0, 1.86]) b.box(0, y, -0.75, 1.94, 0.06, 1.49, { c: C.cyan, glow: 1, skip: '' }); for (const s of [-1, 1]) b.box(s * 0.95, 0, -0.75, 0.06, 1.9, 1.49, { c: C.pink, glow: 0.8, skip: '' }); b.box(0, 0.6, -0.02, 0.9, 0.5, 0.02, { c: C.yellow, glow: 1, skip: '' }); };
M['cart:kCart'] = (b) => { b.box(0, 0.2, -1.2, 1.7, 0.7, 2.2, { c: C.white, gloss: 0.7 }); b.box(0, 0.9, -1.4, 1.2, 0.15, 1.4, { c: C.dark2 }); b.box(0, 0.55, -0.08, 1.2, 0.14, 0.04, { c: C.cyan, glow: 1, skip: '' }); for (const z of [-0.4, -2.0]) for (const s of [-1, 1]) { b.push(s * 0.88, 0.2, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.2, 0.2, 0.1, 10, { c: C.dark2, top: C.pink, topGlow: 0.8 }); b.pop(); } };
M['pit:kGrid'] = (b) => { b.box(0, -0.03, -0.8, 2.2, 0.04, 1.6, { c: 0x05040c, skip: '' }); for (let i = 0; i < 6; i++) b.box(0, 0, -0.1 - i * 0.28, 2.1, 0.02, 0.03, { c: C.cyan, glow: 1, skip: '' }); for (let i = 0; i < 7; i++) b.box(-0.9 + i * 0.3, 0, -0.8, 0.03, 0.02, 1.5, { c: C.pink, glow: 1, skip: '' }); for (const z of [0.04, -1.64]) b.box(0, 0, z, 2.25, 0.1, 0.12, { c: C.yellow, glow: 0.9, skip: '' }); };
M['log:kTube'] = (b) => { hcyl(b, 0, 0.34, -0.45, 0.34, 2.3, 12, { c: C.dark2, gloss: 0.9 }); for (const x of [-0.7, 0, 0.7]) hcyl(b, x, 0.34, -0.45, 0.36, 0.08, 12, { c: C.pink, glow: 1 }); };
M['ramp:kRamp'] = (b) => ramp(b, { c: C.dark, top: 0x1c1a2c, side: C.dark2, gloss: 0.9 }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.06, 0], [s * hw, h + 0.04, -L]], 0.05, 4, { c: s < 0 ? C.cyan : C.pink, glow: 1 }); for (let i = 1; i < 8; i++) { const t = i / 8; bb.push(0, h * t + 0.03, -L * t, 0, 1, Math.atan2(h, L)); bb.box(0, 0, 0, 1.6, 0.02, 0.06, { c: C.violet, glow: 1, skip: '' }); bb.pop(); } });
// Poyezd: oq-pushti magnit poyezd va o'q kabi tez poyezd
function maglev(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1, prof = roundProfile(1.08, 2.7, 0.6, 10);
  b.extrude(prof, z1, z0, { c: C.white, gloss: 0.9, metal: 0.2 });
  for (const s of [-1, 1]) { b.box(s * 1.06, 2.2, zm, 0.04, 0.55, len - 1.2, { c: 0x1a1a30, gloss: 1, skip: '' }); b.box(s * 1.08, 1.5, zm, 0.03, 0.1, len - 0.6, { c: C.pink, glow: 1, skip: '' }); }
  b.box(0, 0.45, zm, 1.6, 0.12, len - 0.8, { c: C.cyan, glow: 1, skip: '' });
  if (head) { b.push(0, 1.95, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.35, 0], [1.2, 0.9], [0.7, 1.8], [0.001, 2.1]], 14, { c: C.white, gloss: 0.9 }); b.pop(); b.ball(0, 2.5, z0 + 1.0, 0.75, 0.4, 0.8, { seg: 12, rows: 6, c: 0x1a1a30, gloss: 1 }); b.box(0, 1.2, z0 + 1.6, 1.2, 0.08, 0.2, { c: C.pink, glow: 1, skip: '' }); }
}
function bullet(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1, prof = [[-1.0, 0.6], [1.0, 0.6], [1.1, 1.6], [0.9, 3.0], [0.4, 3.34], [-0.4, 3.34], [-0.9, 3.0], [-1.1, 1.6]];
  b.extrude(prof, z1, z0, { c: 0x16142a, gloss: 1, metal: 0.5 });
  for (const s of [-1, 1]) { b.box(s * 1.08, 1.55, zm, 0.04, 0.16, len - 0.4, { c: C.cyan, glow: 1, skip: '' }); b.box(s * 0.98, 2.6, zm, 0.04, 0.3, len - 2, { c: C.violet, glow: 0.8, skip: '' }); }
  if (head) { b.push(0, 1.9, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.2, 0], [0.9, 1.6], [0.3, 2.9], [0.001, 3.2]], 10, { c: 0x16142a, gloss: 1, metal: 0.5 }); b.pop(); b.ball(0, 2.5, z0 + 1.2, 0.5, 0.3, 1.2, { seg: 10, rows: 5, c: C.cyan, glow: 0.8 }); }
}
M['train:kMaglev:head'] = (b) => maglev(b, true); M['train:kMaglev:car'] = (b) => maglev(b, false);
M['train:kBullet:head'] = (b) => bullet(b, true); M['train:kBullet:car'] = (b) => bullet(b, false);
// Harakatlanuvchilar: yondan kirib keladigan uchar mashina, tushadigan lazer shlagbaum, dumalovchi shar-robot
M['block:kFlyCar'] = (b) => {
  b.push(0, 1.2, -0.75); b.ball(0, 0, 0, 1.0, 0.72, 0.78, { seg: 14, rows: 8, c: C.pink, top: 0xff9ae8, gloss: 0.9 }); b.ball(0, 0.72, 0, 0.66, 0.6, 0.55, { seg: 12, rows: 7, c: 0x1a1a30, gloss: 1 }); b.pop();
  b.box(0, 0.5, -0.75, 1.6, 0.08, 1.1, { c: C.cyan, glow: 1, skip: '' }); for (const s of [-1, 1]) b.ball(s * 0.95, 0.95, -0.75, 0.14, 0.1, 0.35, { seg: 6, rows: 4, c: 0xffffff, glow: 1 });
};
// shlagbaum: aylanish nuqtasi (ustun) koordinata boshida, qo'l +x tomonga butun yo'lak bo'ylab cho'ziladi
M['high:kLaserArm'] = (b) => { b.box(1.12, -0.07, -0.15, 2.24, 0.14, 0.14, { c: C.dark2, gloss: 0.8 }); b.box(1.15, -0.02, -0.15, 2.1, 0.05, 0.18, { c: 0xff2040, glow: 1, skip: '' }); for (let i = 0; i < 5; i++) b.box(0.35 + i * 0.4, -0.5, -0.15, 0.03, 0.45, 0.03, { c: 0xff2040, glow: 1, skip: '' }); };
M['deco:kLaserPost'] = (b) => { b.box(0, 0, -0.15, 0.3, 1.7, 0.3, { c: C.dark2, gloss: 0.8 }); b.box(0, 1.5, -0.15, 0.34, 0.12, 0.34, { c: 0xff2040, glow: 1, skip: '' }); };
M['low:kRoll'] = (b) => { b.ball(0, 0, 0, 0.5, 0.5, 0.5, { seg: 16, rows: 10, c: C.white, gloss: 0.9 }); ring(b, 0, 0, 0, 0.51, 0.05, { c: C.cyan, glow: 1 }, 'x', 24); b.ball(0, 0, 0.42, 0.14, 0.14, 0.1, { seg: 8, rows: 5, c: C.pink, glow: 1 }); };
// Maxsus bonus: Robot haydovchi — nurli mikrosxema
M['pick:w:kelajak'] = (b) => {
  b.box(0, -0.3, 0, 0.56, 0.6, 0.12, { c: 0x16142a, gloss: 1, skip: '' });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box(s * 0.34, -0.18 + i * 0.13, 0, 0.12, 0.04, 0.04, { c: C.yellow, glow: 1, skip: '' });
  b.box(0, -0.1, 0.07, 0.3, 0.3, 0.02, { c: C.cyan, glow: 1, skip: '' }); b.box(0, -0.1, 0.08, 0.14, 0.14, 0.02, { c: C.pink, glow: 1, skip: '' });
};

const life = [
  { n: 14, move: 'fly', x: [10, 70], y: [5, 30], scale: [0.9, 1.2], speed: 26, build: (b) => { b.ball(0, 0, 0, 0.9, 0.42, 1.7, { seg: 12, rows: 6, c: C.dark2, top: 0x3a3a5a, gloss: 0.9 }); b.box(0, -0.3, 0, 1.2, 0.06, 2.6, { c: C.cyan, glow: 1, skip: '' }); b.ball(0, 0, -1.6, 0.3, 0.2, 0.2, { seg: 6, rows: 4, c: 0xff3050, glow: 1 }); b.ball(0, 0, 1.6, 0.3, 0.2, 0.2, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); } },
  { n: 6, move: 'along', toward: true, x: [12, 40], y: [8, 20], scale: [1, 1.3], speed: 30, amp: 0.5, build: (b) => { b.ball(0, 0, 0, 1.0, 0.5, 2.0, { seg: 12, rows: 6, c: C.white, gloss: 0.9 }); b.box(0, 0.5, 0, 1.6, 0.1, 0.3, { c: 0xff2040, glow: 1, skip: '' }); b.box(0, 0.5, 0.3, 1.6, 0.1, 0.3, { c: 0x3060ff, glow: 1, skip: '' }); } },
  { n: 8, move: 'spin', x: [6, 14], y: [4, 9], scale: [0.6, 1], spin: 2, build: (b) => { b.box(0, -0.1, 0, 0.5, 0.2, 0.5, { c: C.dark2, skip: '' }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; b.cyl(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45, 0.25, 0.25, 0.03, 10, { c: C.cyan, glow: 0.8 }); } b.ball(0, -0.25, 0, 0.08, 0.08, 0.08, { seg: 5, rows: 3, c: C.pink, glow: 1 }); } },
];

export default {
  people: false,
  sky: {
    top: '#07031a', mid: '#25083f', hor: '#ff3fb0', fog: '#1c0a2e', sun: '#c8b0ff', sunI: 1.5, sky: '#8a5cff', gnd: '#1a0a2a', hemi: 1.05,
    night: 1, lamp: 2.0, stars: 0.25, cloud: '#3a1656', cloudA: 0.4, hill: '#150826', city: '#0c0618', snow: '#ff7ad9',
    dir: [0.3, 0.6, 0.5], disc: [0.2, 0.25, -1], near: 50, far: 178, envI: 0.8, haze: 0.75,
  },
  skyline(k) {
    for (let x = 0; x < k.W;) { const w = k.r.range(14, 40); k.box(x, w * 0.9, k.r.range(50, 190), 0.55); x += w * k.r.range(0.85, 1.05); }
    for (let x = 0; x < k.W; x += 512) { k.tvTower(x + 250); k.box(x + 420, 30, 230, 0.6); }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { b.box(s * 7.6, -0.5, 0, 1.2, 13, 1.2, { c: C.dark2, gloss: 0.9 }); for (let y = 0; y < 12; y += 1.5) b.box(s * 7.6, y, 0, 1.24, 0.12, 1.24, { c: y % 3 < 1.5 ? C.pink : C.cyan, glow: 1, skip: '' }); } b.box(0, 12.5, 0, 16.4, 0.8, 1.2, { c: C.dark2 }); b.box(0, 12.7, 0.62, 14, 0.3, 0.04, { c: C.cyan, glow: 1, skip: '' }); },
  birds: [], motes: 'neon',
  models: M, track, backdrop(B) {
    B.stars({ n: 500, below: false });
    B.planet({ dir: [-0.5, 0.42, -0.8], dist: 330, r: 40, a: '#ff5ac8', b: '#6a2aff', c: '#ffd0f4', glow: '#ff9ae8', bands: 10, light: [0.6, 0.3, 0.6] });
    B.glow({ dir: [0.2, 0.05, -1], size: 420, a: '#ff3fb0', b: '#1a0628', soft: 0.6 });
  },
  life,
};
