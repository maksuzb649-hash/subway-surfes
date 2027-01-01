import { CHUNK, LANE_X, ROOF_Y, PI, ring, along, wideOf, spanOf, SPAN, ramp, carSpan, roundProfile } from '../kit.js';

// OSMON SHAHRI — bulutlar ustidagi ulkan futuristik shahar: suzuvchi binolar, bulutlar orasidagi yo'l,
// uchar transport, osma ko'priklar va ulkan osmon minoralari. Pastda — bulut dengizi.

const C = { white: 0xf4f7fb, pearl: 0xe3e9f2, gold: 0xf0c254, glass: 0x8fd4ff, glassD: 0x4a9ad8, sky: 0x5fb8ff, rockA: 0x9a8f86, rockB: 0xc9bfb3, green: 0x6cc24a, cloud: 0xffffff, cloudS: 0xdfeaf7, coral: 0xff8a6a };

function puff(b, x, y, z, s, r) {      // bulut: bir nechta oq shar
  for (let i = 0; i < 5; i++) b.ball(x + r.range(-1.2, 1.2) * s, y + r.range(-0.2, 0.5) * s, z + r.range(-0.8, 0.8) * s, s * r.range(0.7, 1.1), s * r.range(0.45, 0.7), s * r.range(0.6, 0.9), { seg: 9, rows: 5, c: C.cloudS, top: C.cloud });
}
function cloudSea(b, r, y = -14) { for (let i = 0; i < 9; i++) puff(b, r.pick([-1, 1]) * r.range(8, 85), y + r.range(-3, 2), -r.range(0, CHUNK), r.range(3, 7), r); }

// ---------- Yo'l: oq-oltin osma yo'l, ostida arkalar ----------
function track(b, r, far) {
  b.box(0, -0.5, -CHUNK / 2, 9.0, 0.38, CHUNK, { c: 0xb8c6d8, top: 0xaebdd2, skip: '', gloss: 0.5 });
  for (const s of [-1, 1]) {
    b.box(s * 4.5, -0.12, -CHUNK / 2, 0.22, 0.2, CHUNK, { c: C.gold, skip: 'b', gloss: 0.8, metal: 0.8 });
    if (!far) { along(4, (z) => b.cyl(s * 4.5, 0.08, z, 0.05, 0.05, 0.9, 5, { c: C.gold, metal: 0.8 })); b.box(s * 4.5, 0.95, -CHUNK / 2, 0.08, 0.08, CHUNK, { c: C.gold, skip: '', metal: 0.8, gloss: 0.8 }); b.box(s * 4.5, 0.35, -CHUNK / 2, 0.03, 0.55, CHUNK, { c: C.glass, glow: 0.15, gloss: 1, skip: '' }); }
  }
  for (const X of LANE_X) {
    b.box(X, -0.13, -CHUNK / 2, 2.3, 0.02, CHUNK, { c: 0x8fa3bf, skip: 'b', gloss: 0.6 });
    for (const s of [-1, 1]) b.box(X + s * 1.2, -0.12, -CHUNK / 2, 0.1, 0.02, CHUNK, { c: C.sky, glow: 0.7, skip: 'b' });
    if (!far) for (let t = 2; t < CHUNK; t += 4) b.box(X, -0.12, -t, 0.14, 0.02, 1.6, { c: 0xf4f8ff, skip: 'b' });
  }
  if (far) return;
  for (const z of [-8, -28]) {               // ostidagi ark
    const pts = []; for (let i = 0; i <= 10; i++) { const a = PI * i / 10; pts.push([-4.2 + 8.4 * i / 10, -0.7 - Math.sin(a) * 2.6, z]); }
    b.tube(pts, 0.22, 5, { c: C.white, gloss: 0.5 });
    b.cyl(0, -9, z, 0.5, 0.3, 6.4, 8, { c: C.white, gloss: 0.5 });
  }
}

// ---------- Manzara ----------
/** Suzuvchi orol: teskari konus tosh, ustida maysa */
function island(b, r, x, y, z, R, fn) {
  b.lathe(x, y - R * 1.4, z, [[0.001, 0, C.rockA], [R * 0.45, R * 0.5, C.rockA], [R * 0.9, R * 1.15, C.rockB], [R, R * 1.4, C.rockB]], 10, { hard: true });
  b.disc(x, y, z, R, 14, { c: C.green });
  for (let i = 0; i < 3; i++) puff(b, x + r.range(-R, R), y - R * r.range(0.6, 1.2), z + r.range(-R, R) * 0.6, R * 0.22, r);
  fn?.(x, y, z);
}
/** Oq minora: tik tanasi, oltin gumbaz, shisha derazalar */
function tower(b, r, x, y, z, h, w) {
  b.cyl(x, y, z, w, w * 0.86, h, 12, { c: C.white, gloss: 0.5 });
  for (let k = 1; k < h / 3; k++) ring(b, x, y + k * 3, z, w * (1 - 0.14 * k * 3 / h) + 0.04, 0.08, { c: C.gold, metal: 0.7 }, 'y', 16);
  for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; b.box(x + Math.sin(a) * w * 0.95, y + h * 0.25, z + Math.cos(a) * w * 0.95, 0.6, h * 0.6, 0.12, { c: C.glass, glow: 0.2, gloss: 1 }); }
  b.lathe(x, y + h, z, [[w * 0.9, 0], [w, 0.4], [w * 0.75, w * 0.9], [0.3, w * 1.5], [0.001, w * 1.9]], 12, { c: C.gold, gloss: 0.9, metal: 0.8 });
  b.cyl(x, y + h + w * 1.9, z, 0.08, 0.02, 3, 5, { c: C.gold, metal: 0.9 });
}
/** Shisha osmono'par: pastdan (bulutlar ostidan) chiqadi */
function skyscraper(b, r, x, z, h, w) {
  const y0 = -30;
  b.box(x, y0, z, w, h - y0, w, { c: C.glassD, top: C.white, gloss: 1, metal: 0.3 });
  for (let y = y0 + 4; y < h; y += 4) b.box(x, y, z, w + 0.2, 0.35, w + 0.2, { c: C.white, skip: '' });
  for (const s of [-1, 1]) b.box(x + s * (w / 2 + 0.02), y0, z, 0.3, h - y0, 0.3, { c: C.white, skip: '' });
  b.box(x, h, z, w * 0.6, 3, w * 0.6, { c: C.white, gloss: 0.6 }); b.cyl(x, h + 3, z, 0.15, 0.05, 6, 5, { c: C.gold, metal: 0.9 }); b.ball(x, h + 9, z, 0.3, 0.3, 0.3, { seg: 6, rows: 4, c: 0xff5a5a, glow: 1 });
}
function airship(b, x, y, z, s) {
  b.push(x, y, z, 0, s); b.push(0, 0, 0, 0, 1, PI / 2); b.lathe(0, -4, 0, [[0.001, 0], [1.5, 1], [2, 3.5], [1.7, 6.5], [0.6, 8], [0.001, 8.3]], 12, { c: C.white, gloss: 0.6 }); b.pop();
  b.box(0, -2.6, 0, 1.2, 0.8, 3, { c: C.gold, metal: 0.6 }); for (const s2 of [-1, 1]) b.box(s2 * 1.4, 0.2, 3.5, 1.2, 0.1, 1, { c: C.coral });
  b.pop();
}

const base = (b, r) => { cloudSea(b, r); };
const A = [
  function* (b, r) { base(b, r); yield; island(b, r, -24, 4, -16, 8, (x, y, z) => tower(b, r, x, y, z, 14, 2.2)); yield; island(b, r, 30, 10, -28, 6, (x, y, z) => tower(b, r, x + 1, y, z, 10, 1.6)); yield; },
  function* (b, r) { base(b, r); yield; island(b, r, 20, 2, -14, 9, (x, y, z) => { tower(b, r, x - 2, y, z, 18, 2.6); tower(b, r, x + 4, y, z + 2, 9, 1.4); }); yield; island(b, r, -34, 14, -30, 5); puff(b, -12, 6, -30, 2.5, r); yield; },
];
const B = [
  function* (b, r) { base(b, r); yield; skyscraper(b, r, -16, -12, 38, 7); skyscraper(b, r, -28, -30, 52, 9); yield; skyscraper(b, r, 18, -22, 44, 8); yield; airship(b, 40, 22, -20, 1.6); yield; },
  function* (b, r) { base(b, r); yield; skyscraper(b, r, 16, -8, 30, 6); skyscraper(b, r, 26, -28, 60, 10); yield; island(b, r, -26, 8, -22, 7, (x, y, z) => tower(b, r, x, y, z, 12, 2)); yield; },
];
const Cc = [
  function* (b, r) {          // osmon bog'i: orol ustida daraxtlar va sharshara
    base(b, r); yield;
    island(b, r, -20, 3, -20, 10, (x, y, z) => {
      for (let i = 0; i < 6; i++) { const a = i * 1.05, d = r.range(2, 7), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d * 0.7; b.cyl(tx, y, tz, 0.2, 0.14, 2.5, 5, { c: 0x7a5a3a }); b.ball(tx, y + 3.4, tz, 1.5, 1.3, 1.5, { seg: 8, rows: 5, c: 0x4f9a3a, top: 0x9ad65a }); }
      b.box(x + 9.4, y - 12, z, 1.6, 12, 0.3, { c: C.glass, glow: 0.5, gloss: 1 });
      b.cyl(x, y, z, 1.6, 1.6, 0.3, 10, { c: C.white }); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; b.cyl(x + Math.cos(a) * 1.4, y + 0.3, z + Math.sin(a) * 1.4, 0.08, 0.08, 2.4, 5, { c: C.white }); }
      b.lathe(x, y + 2.7, z, [[1.8, 0], [1.2, 0.7], [0.001, 1.4]], 10, { c: C.gold, metal: 0.7 });
    }); yield;
    island(b, r, 28, 12, -12, 6); yield;
  },
  function* (b, r) { base(b, r); yield; for (let i = 0; i < 3; i++) island(b, r, r.pick([-1, 1]) * r.range(14, 40), r.range(-2, 16), -r.range(5, 35), r.range(3, 6)); yield; airship(b, -36, 18, -24, 1.2); yield; },
];
/** Osma ko'prik: baland pilonlar va arqonlar */
const BRIDGE = [
  function* (b, r) {
    base(b, r); yield;
    for (const s of [-1, 1]) {
      b.box(s * 5.6, -12, -20, 1.2, 36, 1.2, { c: C.white, gloss: 0.5 });
      b.box(s * 5.6, 24, -20, 1.6, 1.2, 1.6, { c: C.gold, metal: 0.8 });
      for (const dir of [-1, 1]) for (let k = 1; k <= 5; k++) { const z = -20 + dir * k * 4; b.tube([[s * 5.6, 23.5, -20], [s * 4.6, 0.9, z]], 0.05, 3, { c: C.gold, metal: 0.8 }); }
    }
    b.box(0, 22, -20, 12, 0.6, 0.8, { c: C.white, skip: '' });
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:oPlanter'] = (b, r) => {
  b.box(0, 0, -0.25, 2.0, 0.62, 0.48, { c: C.white, gloss: 0.5 }); b.box(0, 0.62, -0.25, 2.06, 0.06, 0.54, { c: C.gold, metal: 0.7, skip: '' });
  for (let i = 0; i < 9; i++) { const x = -0.85 + i * 0.21; b.ball(x, 0.78, -0.25 + r.range(-0.1, 0.1), 0.14, 0.18, 0.14, { seg: 6, rows: 4, c: 0x4f9a3a }); b.ball(x, 0.92, -0.25, 0.07, 0.07, 0.07, { seg: 5, rows: 3, c: r.pick([0xff6a8a, 0xffd24a, 0xffffff, 0xb07aff]) }); }
};
M['low:oBarrier'] = (b) => {
  for (const s of [-1, 1]) b.cyl(s * 0.95, 0, -0.25, 0.1, 0.1, 0.95, 8, { c: C.gold, metal: 0.8, gloss: 0.8 });
  b.box(0, 0.3, -0.25, 1.9, 0.5, 0.1, { c: C.white, gloss: 0.6 }); b.box(0, 0.42, -0.19, 1.6, 0.12, 0.02, { c: C.sky, glow: 1, skip: '' });
  b.box(0, 0.88, -0.25, 2.0, 0.07, 0.12, { c: C.gold, metal: 0.8, skip: '' });
};
const banner = (b, w, r) => {
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.1); b.cyl(x, 0, -0.25, 0.09, 0.07, 3.2, 8, { c: C.white, gloss: 0.5 }); b.ball(x, 3.25, -0.25, 0.16, 0.16, 0.16, { seg: 6, rows: 4, c: C.gold, metal: 0.8 }); }
  b.box(0, 2.9, -0.25, w, 0.08, 0.08, { c: C.gold, metal: 0.8, skip: '' });
  b.box(0, 1.3, -0.25, w - 0.35, 1.55, 0.05, { c: C.sky, top: 0x9ad8ff, skip: '' });
  b.box(0, 1.9, -0.21, w - 0.9, 0.35, 0.02, { c: C.white, glow: 0.4, skip: '' });
  b.box(0, 1.3, -0.24, w - 0.35, 0.08, 0.07, { c: C.gold, metal: 0.7, skip: '' });
};
M['high:oBanner'] = spanOf(banner, SPAN.high); M['wideHigh:oBannerW'] = spanOf(banner, SPAN.wideHigh); M['gantry:oGantry'] = spanOf(banner, SPAN.gantry);
M['wideLow:oPlanterW'] = wideOf(M['low:oPlanter']);
M['mid:oRail'] = (b) => { b.box(0, 1.08, -0.15, 2.2, 0.22, 0.14, { c: C.glass, glow: 0.35, gloss: 1, skip: '' }); b.box(0, 1.3, -0.15, 2.3, 0.06, 0.18, { c: C.gold, metal: 0.8, skip: '' }); for (const s of [-1, 1]) b.cyl(s * 1.12, 0, -0.15, 0.06, 0.06, 1.35, 6, { c: C.white }); };
M['block:oKiosk'] = (b) => {
  b.box(0, 0, -0.75, 1.9, 1.9, 1.4, { c: C.white, gloss: 0.5 }); b.box(0, 0.9, -0.04, 1.5, 0.8, 0.04, { c: C.glass, glow: 0.3, gloss: 1, skip: '' });
  b.box(0, 1.9, -0.6, 2.1, 0.1, 1.9, { c: C.coral, skip: '' }); for (let i = 0; i < 5; i++) b.box(-0.84 + i * 0.42, 1.78, 0.32, 0.4, 0.14, 0.06, { c: i % 2 ? C.white : C.coral, skip: '' });
  b.cyl(0, 2.0, -0.75, 0.05, 0.05, 0.5, 5, { c: C.gold }); b.ball(0, 2.58, -0.75, 0.12, 0.12, 0.12, { seg: 6, rows: 4, c: C.gold, glow: 0.6 });
};
M['block:oTurbine'] = (b) => {
  b.lathe(0, 0, -0.75, [[0.95, 0], [0.9, 0.3], [0.7, 2.3], [0.001, 2.55]], 10, { c: C.white, gloss: 0.5 });
  b.push(0, 1.6, 0.1); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; b.push(0, 0, 0, 0, 1, 0, a); b.box(0, 0.1, 0, 0.18, 0.95, 0.05, { c: C.pearl, skip: '' }); b.pop(); } b.ball(0, 0, 0, 0.16, 0.16, 0.16, { seg: 6, rows: 4, c: C.gold, metal: 0.8 }); b.pop();
  ring(b, 0, 1.2, -0.75, 0.82, 0.05, { c: C.sky, glow: 1 }, 'y', 18);
};
M['cart:oLuggage'] = (b, r) => {
  b.box(0, 0.25, -1.2, 1.8, 0.12, 2.3, { c: C.gold, metal: 0.6 }); for (const z of [-0.3, -2.1]) for (const s of [-1, 1]) { b.push(s * 0.8, 0.14, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.14, 0.14, 0.1, 8, { c: 0x2a2f3a }); b.pop(); }
  for (let i = 0; i < 4; i++) b.box(r.range(-0.5, 0.5), 0.37, -0.4 - i * 0.5, r.range(0.5, 0.8), r.range(0.35, 0.6), 0.4, { c: r.pick([C.coral, C.sky, 0x8a5ad8, 0xffd24a]) });
};
M['pit:oGap'] = (b, r) => {
  b.box(0, -0.05, -0.8, 2.2, 0.06, 1.6, { c: 0xbfe0ff, skip: '' });
  for (let i = 0; i < 5; i++) b.ball(r.range(-0.7, 0.7), -0.02, -r.range(0.3, 1.3), 0.3, 0.05, 0.25, { seg: 6, rows: 3, c: 0xffffff });
  for (const z of [0.02, -1.62]) b.box(0, 0, z, 2.2, 0.08, 0.1, { c: C.gold, metal: 0.8, skip: '' });
  for (const s of [-1, 1]) { b.cyl(s * 1.0, 0, 0.02, 0.06, 0.06, 0.7, 5, { c: C.white }); b.ball(s * 1.0, 0.74, 0.02, 0.09, 0.09, 0.09, { seg: 6, rows: 4, c: 0xff5a5a, glow: 1 }); }
};
M['log:oBeam'] = (b) => { b.push(0, 0.38, -0.45, 0.25); b.box(0, -0.3, 0, 2.3, 0.6, 0.6, { c: C.white, gloss: 0.5, skip: '' }); b.box(0, 0.3, 0, 2.32, 0.06, 0.62, { c: C.gold, metal: 0.8, skip: '' }); b.pop(); };
M['ramp:oRamp'] = (b) => ramp(b, { c: C.white, top: 0xf2f5fa, side: C.pearl, gloss: 0.5 }, (bb, hw, L, h) => {
  for (const s of [-1, 1]) bb.tube([[s * hw, 0.1, 0], [s * hw, h + 0.1, -L]], 0.07, 5, { c: C.gold, metal: 0.8 });
  for (let i = 1; i < 6; i++) { const t = i / 6; bb.push(0, h * t + 0.03, -L * t, 0, 1, Math.atan2(h, L)); bb.box(0, 0, 0, 1.2, 0.02, 0.18, { c: C.sky, glow: 0.8, skip: '' }); bb.pop(); }
});
// Poyezd: osma tramvay kabinalari (oq-moviy, katta oyna, tepada pantograf) va uchar avtobus
function tram(b, head) {
  const [z0, z1] = carSpan(head), prof = roundProfile(1.08, 2.75, 0.55, 8);
  b.extrude(prof, z1, z0, { c: C.white, gloss: 0.6 });
  for (const s of [-1, 1]) { b.box(s * 1.05, 1.7, (z0 + z1) / 2, 0.04, 1.0, (z0 - z1) - 1.6, { c: C.glass, glow: 0.25, gloss: 1, skip: '' }); b.box(s * 1.07, 1.1, (z0 + z1) / 2, 0.03, 0.14, (z0 - z1) - 0.6, { c: C.gold, metal: 0.7, skip: '' }); }
  b.box(0, ROOF_Y - 0.04, (z0 + z1) / 2, 1.3, 0.08, (z0 - z1) - 2, { c: C.pearl, skip: 'b' });
  for (const z of [z0 - 3, z1 + 3]) { b.box(0, ROOF_Y + 0.04, z, 0.5, 0.3, 0.5, { c: C.gold, metal: 0.8 }); }
  if (head) { b.ball(0, 1.9, z0 + 0.1, 1.08, 1.3, 1.0, { seg: 14, rows: 8, c: C.white, gloss: 0.6 }); b.ball(0, 2.2, z0 + 0.55, 0.9, 0.7, 0.55, { seg: 12, rows: 6, c: C.glass, glow: 0.3, gloss: 1 }); }
}
function hover(b, head) {
  const [z0, z1] = carSpan(head), prof = [[-1.0, 0.9], [1.0, 0.9], [1.1, 1.5], [1.0, 2.9], [0.6, 3.34], [-0.6, 3.34], [-1.0, 2.9], [-1.1, 1.5]];
  b.extrude(prof, z1, z0, { c: C.pearl, gloss: 0.7, metal: 0.3 });
  b.box(0, 0.55, (z0 + z1) / 2, 1.6, 0.25, (z0 - z1) - 1, { c: C.sky, glow: 1, skip: '' });
  for (const s of [-1, 1]) { b.box(s * 1.06, 2.2, (z0 + z1) / 2, 0.04, 0.55, (z0 - z1) - 1.2, { c: C.glassD, gloss: 1, skip: '' }); b.box(s * 1.08, 1.5, (z0 + z1) / 2, 0.03, 0.12, (z0 - z1) - 0.4, { c: C.gold, metal: 0.8, skip: '' }); }
  if (head) { b.push(0, 2.1, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.25, 0], [1.1, 0.8], [0.6, 1.6], [0.001, 1.9]], 12, { c: C.pearl, gloss: 0.7, metal: 0.3 }); b.pop(); b.ball(0, 2.45, z0 + 0.9, 0.7, 0.45, 0.7, { seg: 10, rows: 6, c: C.glassD, gloss: 1, glow: 0.2 }); }
}
M['train:oTram:head'] = (b) => tram(b, true); M['train:oTram:car'] = (b) => tram(b, false);
M['train:oHover:head'] = (b) => hover(b, true); M['train:oHover:car'] = (b) => hover(b, false);
// Harakatlanuvchilar
M['block:oDropCargo'] = (b) => { b.box(0, 0, -0.75, 1.8, 1.9, 1.4, { c: C.coral, gloss: 0.4 }); for (const y of [0.3, 1.55]) b.box(0, y, -0.75, 1.84, 0.1, 1.44, { c: C.white, skip: '' }); b.box(0, 1.9, -0.75, 1.0, 0.15, 0.6, { c: C.gold, metal: 0.8 }); };
M['deco:oDrone'] = (b) => {
  b.box(0, -0.3, -0.75, 1.2, 0.3, 1.2, { c: C.white, gloss: 0.6, skip: '' });
  for (const [x, z] of [[-0.9, -0.15], [0.9, -0.15], [-0.9, -1.35], [0.9, -1.35]]) { b.cyl(x, -0.2, z, 0.05, 0.05, 0.3, 5, { c: C.gold }); b.cyl(x, 0.1, z, 0.42, 0.42, 0.03, 12, { c: 0xdfe8f2 }); }
  b.ball(0, -0.45, -0.75, 0.12, 0.12, 0.12, { seg: 6, rows: 4, c: C.sky, glow: 1 });
  for (const s of [-1, 1]) b.tube([[s * 0.5, -0.3, -0.75], [s * 0.7, -0.75, -0.75]], 0.02, 3, { c: 0x3a3f4a });
};
M['block:oFlyCar'] = (b) => {              // uchar mashina: balandligi to'siq qutisiga teng (ustidan sakrab bo'lmaydi)
  b.push(0, 1.15, -0.75); b.ball(0, 0, 0, 1.0, 0.75, 0.78, { seg: 14, rows: 8, c: C.coral, top: 0xffb09a, gloss: 0.8 }); b.ball(0, 0.75, 0, 0.7, 0.62, 0.6, { seg: 12, rows: 7, c: C.glass, glow: 0.2, gloss: 1 }); b.pop();
  for (const s of [-1, 1]) b.box(s * 0.75, 0.4, -0.75, 0.5, 0.12, 1.3, { c: C.white, skip: '' });
  b.box(0, 0.35, -0.75, 1.4, 0.06, 0.9, { c: C.sky, glow: 1, skip: '' });
};
M['low:oRoll'] = (b) => { b.ball(0, 0, 0, 0.5, 0.5, 0.5, { seg: 16, rows: 10, c: C.white, stripe: [8, C.gold], gloss: 0.7 }); ring(b, 0, 0, 0, 0.51, 0.04, { c: C.sky, glow: 1 }, 'x', 24); };
// Maxsus bonus: Bulut prujinasi — qanotli bulut
M['pick:w:osmon'] = (b) => {
  for (const [x, y, s] of [[-0.18, 0, 0.26], [0.18, 0.02, 0.24], [0, 0.12, 0.28]]) b.ball(x, y, 0, s, s * 0.75, s * 0.8, { seg: 10, rows: 6, c: 0xeaf4ff, top: 0xffffff, glow: 0.35 });
  for (const s of [-1, 1]) { b.push(s * 0.38, 0.1, -0.05, 0, 1, 0, s * 0.5); b.box(s * 0.2, 0, 0, 0.42, 0.05, 0.22, { c: C.gold, glow: 0.6, metal: 0.6, skip: '' }); b.pop(); }
};

const life = [
  { n: 8, move: 'fly', x: [12, 70], y: [4, 22], scale: [0.9, 1.2], speed: 18, build: (b) => { b.ball(0, 0, 0, 0.9, 0.45, 1.6, { seg: 12, rows: 6, c: 0xff8a6a, top: 0xffc0a8, gloss: 0.8 }); b.ball(0, 0.3, 0.2, 0.55, 0.3, 0.8, { seg: 10, rows: 5, c: 0x8fd4ff, gloss: 1 }); b.box(0, -0.4, 0, 1.1, 0.06, 2.2, { c: 0x5fb8ff, glow: 1, skip: '' }); } },
  { n: 3, move: 'along', toward: false, x: [24, 60], y: [16, 34], scale: [1.3, 1.8], speed: 4, amp: 0.8, build: (b) => airship(b, 0, 0, 0, 1) },
  { n: 6, move: 'bob', x: [14, 50], y: [2, 16], scale: [0.9, 1.3], amp: 1.5, freq: 0.5, build: (b) => {
    b.lathe(0, 0, 0, [[0.3, 0], [1.6, 1.3], [2.0, 2.8], [1.5, 4.0], [0.001, 4.5]], 12, { c: 0xff6a8a, ribs: 12, ribAmp: 0.08 });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; b.tube([[Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.4, -1.4, Math.sin(a) * 0.4]], 0.02, 3, { c: 0x5a4a3a }); }
    b.box(0, -2.0, 0, 0.9, 0.6, 0.9, { c: 0xa07a4a });
  } },
];

export default {
  people: false,
  sky: {
    top: '#1a62d8', mid: '#5aa8f2', hor: '#d8ecfb', fog: '#c4dcf2', sun: '#fff0cc', sunI: 2.3, sky: '#a9d4fa', gnd: '#c9d6e4', hemi: 1.15,
    night: 0, lamp: 0.8, stars: 0, cloud: '#ffffff', cloudA: 0.9, hill: '#e4f0fb', city: '#a9c6e6', snow: '#ffffff',
    dir: [-0.6, 0.62, 0.35], disc: [-0.45, 0.32, -1], near: 80, far: 200, envI: 0.75, haze: 0.45,
  },
  skyline(k) {
    k.range({ base: 14, amp: 22, freq: 2, rough: 0.35, seed: 5, sharp: 0.6 });
    for (let x = 0; x < k.W; x += k.r.range(60, 160)) { const h = k.r.range(60, 150), w = k.r.range(10, 22); k.box(x, w, h, 0.25); k.minaret(x + w / 2, h + 20, 3); }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: BRIDGE },
  gate(b) {
    for (const s of [-1, 1]) { b.cyl(s * 7.6, -4, 0, 0.6, 0.5, 15, 10, { c: C.white, gloss: 0.5 }); b.lathe(s * 7.6, 11, 0, [[0.6, 0], [0.8, 0.5], [0.001, 2.2]], 10, { c: C.gold, metal: 0.8 }); for (let y = 0; y < 10; y += 3) ring(b, s * 7.6, y, 0, 0.62, 0.07, { c: C.gold, metal: 0.8 }, 'y', 14); }
  },
  birds: [], motes: 'cotton',
  models: M, track, backdrop(B) {
    B.glow({ dir: [-0.45, 0.32, -1], size: 260, a: '#fff6d8', b: '#ffffff', soft: 0.1 });
    B.glow({ dir: [0.6, 0.05, -0.8], size: 380, a: '#ffffff', b: '#e8f4ff', soft: 0.95, add: false });
    B.planet({ dir: [0.55, 0.5, -0.7], dist: 330, r: 18, rock: 1, a: '#f4f4f8', b: '#b8c4d8', c: '#ffffff', glow: '#e8f0ff', light: [-0.5, 0.4, 0.6] });
  },
  life,
};
