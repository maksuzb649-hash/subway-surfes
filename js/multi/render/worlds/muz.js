import { CHUNK, LANE_X, ROOF_Y, PI, hcyl, rock, crystal, cluster, ring, along, wideOf, spanOf, SPAN, ramp, carSpan } from '../kit.js';

// MUZ SAYYORASI — ulkan muz tog'lari, muzdan yasalgan shahar, qor bo'ronlari, muz tunnellari va muzli ko'priklar.
// Shaffof ko'k muz ichidan yorug'lik chiqadi, havoda qor uchib yuradi.

const C = { snow: 0xf2f8ff, snowS: 0xd4e4f4, ice: 0x9fd8ff, iceD: 0x4aa2e0, iceG: 0x7fe4ff, deep: 0x1f5aa0, frost: 0xe8faff, rock: 0x6a7a90, orange: 0xff8a3a, red: 0xe0483a };

function ice(o = {}) { return { c: C.ice, top: C.frost, gloss: 1, glow: 0.12, ...o }; }
function ground(b, r) {
  for (const s of [-1, 1]) {
    b.box(s * 6.8, -0.3, -CHUNK / 2, 4.4, 0.35, CHUNK, { c: C.snowS, top: C.snow, skip: '' });
    b.box(s * 48, -0.5, -CHUNK / 2, 78, 0.3, CHUNK, { c: C.snowS, top: C.snow, skip: '' });
    for (let i = 0; i < 5; i++) b.ball(s * r.range(9, 30), -0.3, -r.range(2, 38), r.range(1.5, 4), r.range(0.4, 1), r.range(1.5, 3.5), { seg: 8, rows: 4, c: C.snowS, top: C.snow });
  }
}

// ---------- Yo'l: shaffof muz plitalar, qor chetlari ----------
function track(b, r, far) {
  b.box(0, -0.45, -CHUNK / 2, 9.3, 0.3, CHUNK, { c: C.deep, top: 0x3a7ac0, skip: '' });
  for (const X of LANE_X) {
    b.box(X, -0.2, -CHUNK / 2, 2.35, 0.12, CHUNK, { c: C.iceD, top: 0x8ccdf6, gloss: 1, skip: 'b' });
    if (!far) for (let t = 3; t < CHUNK; t += 6) b.box(X + r.range(-0.6, 0.6), -0.075, -t, r.range(0.4, 1.2), 0.01, 0.03, { c: C.frost, glow: 0.5, skip: 'b' });
    for (const s of [-1, 1]) b.box(X + s * 1.22, -0.18, -CHUNK / 2, 0.08, 0.1, CHUNK, { c: C.iceG, glow: 0.7, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.45, -0.3, -CHUNK / 2, 0.7, 0.5, CHUNK, { c: C.snowS, top: C.snow, skip: 'b' }); if (!far) along(8, (z) => crystal(b, s * 4.5, 0.15, z, 0.9, 0.16, ice({ glow: 0.5 }))); }
}

// ---------- Manzara ----------
function iceMountain(b, r, x, z, R, H) {
  b.lathe(x, -0.5, z, [[R, 0, C.iceD], [R * 0.62, H * 0.45, C.ice], [R * 0.2, H * 0.9, C.frost], [0.001, H, C.snow]], 7, { hard: true, gloss: 0.8, glow: 0.1 });
  for (let i = 0; i < 3; i++) { const a = r.range(0, PI * 2); crystal(b, x + Math.cos(a) * R * 0.6, -0.5, z + Math.sin(a) * R * 0.6, H * r.range(0.3, 0.5), R * 0.2, ice({ glow: 0.25 }), Math.cos(a) * 0.3, Math.sin(a) * 0.3); }
}
function iceHouse(b, r, x, z, w, h) {
  b.box(x, -0.3, z, w, h, w, ice({ glow: 0.18 }));
  for (let y = 1; y < h - 1; y += 2.2) for (const s of [-1, 1]) b.box(x + s * (w / 2 + 0.01), y, z, 0.03, 0.9, w * 0.5, { c: 0xfff0b0, glow: 0.9, skip: '' });
  b.lathe(x, h - 0.3, z, [[w * 0.72, 0], [w * 0.5, w * 0.5], [0.001, w * 1.1]], 4, { c: C.frost, gloss: 0.9 });
}
function igloo(b, x, z, R) {
  b.ball(x, -0.3, z, R, R * 0.85, R, { seg: 12, rows: 6, c: C.snow, top: 0xffffff });
  for (let k = 1; k < 4; k++) ring(b, x, -0.3 + k * R * 0.22, z, R * Math.cos(Math.asin(Math.min(0.99, k * 0.26))) + 0.02, 0.03, { c: C.snowS }, 'y', 16);
  b.box(x, -0.3, z + R * 0.9, R * 0.5, R * 0.5, R * 0.5, { c: C.snow }); b.box(x, -0.3, z + R * 1.16, R * 0.34, R * 0.38, 0.02, { c: 0xffb04a, glow: 0.9, skip: '' });
}
function spikeField(b, r, s, n) { for (let i = 0; i < n; i++) crystal(b, s * r.range(8, 22), -0.3, -r.range(2, 38), r.range(1.5, 5), r.range(0.25, 0.6), ice({ glow: 0.3 }), r.range(-0.4, 0.4), r.range(-0.4, 0.4)); }

const A = [
  function* (b, r) { ground(b, r); yield; spikeField(b, r, -1, 7); spikeField(b, r, 1, 6); yield; iceMountain(b, r, -40, -20, 16, 34); yield; },
  function* (b, r) { ground(b, r); yield; iceMountain(b, r, 38, -12, 14, 28); iceMountain(b, r, -30, -30, 10, 20); yield; igloo(b, -10, -14, 2.2); igloo(b, 11, -30, 1.8); yield; },
];
const B = [
  function* (b, r) {          // muz shahri: minoralar va uylar
    ground(b, r); yield;
    for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; iceHouse(b, r, s * r.range(12, 22), -5 - i * 9, r.range(4, 6), r.range(6, 14)); } yield;
    for (const s of [-1, 1]) { b.cyl(s * 30, -0.3, -20, 2.4, 1.8, 24, 8, ice({ glow: 0.2 })); b.lathe(s * 30, 23.7, -20, [[2.6, 0], [1.6, 2.5], [0.001, 7]], 8, { c: C.frost, gloss: 0.9 }); }
    yield;
  },
  function* (b, r) { ground(b, r); yield; for (let i = 0; i < 3; i++) igloo(b, (i % 2 ? 1 : -1) * r.range(9, 16), -6 - i * 12, r.range(1.8, 2.6)); yield; iceHouse(b, r, -24, -20, 7, 16); iceHouse(b, r, 26, -28, 6, 12); yield; },
];
const Cc = [
  function* (b, r) {          // muzlik kanyoni: ikki tomonda baland muz devorlari, yoriqlaridan nur
    ground(b, r); yield;
    for (const s of [-1, 1]) {
      for (let z = 0; z < CHUNK; z += 8) rock(b, s * r.range(13, 16), r.range(2, 5), -z - 4, 4, r.range(7, 11), 5, ice({ glow: 0.15 }), r.int(1, 90));
      for (let i = 0; i < 4; i++) b.box(s * 11.6, r.range(1, 8), -r.range(2, 38), 0.05, r.range(1.5, 4), 0.1, { c: C.iceG, glow: 1, skip: '' });
    }
    yield;
  },
  function* (b, r) { ground(b, r); yield; b.box(-24, -0.42, -20, 22, 0.1, 30, { c: C.iceD, top: 0x6ab8ec, gloss: 1, skip: '' }); for (let i = 0; i < 5; i++) crystal(b, -24 + r.range(-9, 9), -0.3, -20 + r.range(-12, 12), r.range(1, 3), r.range(0.3, 0.5), ice({ glow: 0.35 })); yield; spikeField(b, r, 1, 7); yield; },
];
/** Muz tunneli: arkalar, shiftdan sumalaklar osilgan */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 4.5) {
      const pts = []; for (let i = 0; i <= 12; i++) { const a = PI * i / 12; pts.push([Math.cos(a) * 9, -0.3 + Math.sin(a) * 9.5, -t]); }
      b.tube(pts, 0.85, 5, ice({ glow: 0.2 }));
      for (let k = 0; k < 4; k++) { const a = r.range(0.5, 2.6); b.push(Math.cos(a) * 8.1, Math.sin(a) * 8.7 - 0.3, -t); b.lathe(0, 0, 0, [[0.22, 0], [0.001, -r.range(0.8, 1.6)]], 5, { c: C.frost, gloss: 1, glow: 0.3 }); b.pop(); }
    }
    yield;
    for (const s of [-1, 1]) b.box(s * 9.2, -0.3, -CHUNK / 2, 1.0, 9.6, CHUNK, ice({ glow: 0.08, skip: '' }));
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:mSpikes'] = (b, r) => { b.box(0, 0, -0.25, 2.0, 0.18, 0.46, { c: C.snowS, top: C.snow }); for (let i = 0; i < 7; i++) crystal(b, -0.85 + i * 0.28, 0.12, -0.25 + r.range(-0.08, 0.08), r.range(0.55, 0.82), 0.12, ice({ glow: 0.35 }), r.range(-0.15, 0.15), r.range(-0.2, 0.2)); };
M['low:mDrift'] = (b, r) => { b.ball(0, 0, -0.25, 1.05, 0.9, 0.42, { seg: 12, rows: 6, c: C.snowS, top: C.snow }); for (let i = 0; i < 3; i++) crystal(b, r.range(-0.7, 0.7), 0.4, -0.2, 0.45, 0.1, ice({ glow: 0.4 }), 0.3, r.range(-0.3, 0.3)); };
const icicles = (b, w, r) => {
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.2), 0, -0.25, 0.42, 3.15, 0.5, ice({ glow: 0.2 }));
  b.box(0, 2.55, -0.25, w, 0.6, 0.55, { c: C.snowS, top: C.snow });
  for (let x = -w / 2 + 0.45; x < w / 2 - 0.35; x += 0.26) { b.push(x, 2.58, -0.25); b.lathe(0, 0, 0, [[0.11, 0], [0.001, -(0.6 + Math.abs(Math.sin(x * 9.1)) * 0.75)]], 5, { c: C.frost, gloss: 1, glow: 0.35 }); b.pop(); }
};
M['high:mIcicle'] = spanOf(icicles, SPAN.high); M['wideHigh:mIcicleW'] = spanOf(icicles, SPAN.wideHigh); M['gantry:mGantry'] = spanOf(icicles, SPAN.gantry);
M['wideLow:mSpikesW'] = wideOf(M['low:mSpikes']);
M['mid:mBar'] = (b) => { hcyl(b, 0, 1.2, -0.15, 0.14, 2.3, 8, ice({ glow: 0.4 })); for (const s of [-1, 1]) { b.cyl(s * 1.12, 0, -0.15, 0.1, 0.1, 1.35, 6, { c: C.snowS, top: C.snow }); } for (let i = 0; i < 6; i++) { b.push(-0.9 + i * 0.36, 1.08, -0.15); b.lathe(0, 0, 0, [[0.05, 0], [0.001, -0.25]], 4, { c: C.frost, gloss: 1 }); b.pop(); } };
M['block:mCube'] = (b, r) => { b.box(0, 0, -0.75, 1.9, 2.5, 1.4, ice({ glow: 0.22 })); b.box(0, 2.5, -0.75, 1.95, 0.15, 1.45, { c: C.snow }); for (let i = 0; i < 5; i++) b.box(r.range(-0.8, 0.8), r.range(0.3, 2.2), -0.04, r.range(0.3, 0.7), 0.02, 0.02, { c: C.frost, glow: 0.8, skip: '' }); };
M['block:mIgloo'] = (b) => { b.ball(0, 0, -0.75, 0.98, 2.5, 0.75, { seg: 12, rows: 8, c: C.snow, top: 0xffffff }); b.box(0, 0, -0.02, 0.6, 1.0, 0.04, { c: 0xffb04a, glow: 0.8, skip: '' }); for (const y of [0.7, 1.4, 2.0]) ring(b, 0, y, -0.75, 0.97 * Math.sqrt(1 - (y / 2.5) ** 2), 0.03, { c: C.snowS }, 'y', 14); };
M['cart:mSled'] = (b) => {
  for (const s of [-1, 1]) { b.tube([[s * 0.75, 0.05, 0.2], [s * 0.75, 0.05, -2.3], [s * 0.75, 0.35, -2.5]], 0.05, 4, { c: C.red }); b.tube([[s * 0.75, 0.05, 0.2], [s * 0.75, 0.25, 0.35]], 0.05, 4, { c: C.red }); }
  b.box(0, 0.35, -1.1, 1.7, 0.18, 2.3, { c: 0x8a5a3a }); b.box(0, 0.53, -1.5, 1.4, 0.45, 1.2, { c: C.orange }); b.box(0, 0.53, -0.4, 1.4, 0.3, 0.6, { c: C.snow });
};
M['pit:mCrack'] = (b, r) => {
  b.box(0, -0.04, -0.8, 2.2, 0.05, 1.6, { c: 0x0a2a5a, skip: '' });
  for (let i = 0; i < 6; i++) crystal(b, r.range(-0.9, 0.9), -0.1, -r.range(0.2, 1.4), r.range(0.15, 0.35), 0.06, ice({ glow: 0.6 }));
  for (const z of [0.04, -1.64]) b.box(0, 0, z, 2.25, 0.14, 0.18, { c: C.snowS, top: C.snow, skip: '' });
};
M['log:mLog'] = (b) => { hcyl(b, 0, 0.36, -0.45, 0.36, 2.3, 10, { c: 0x6a4a34, top: 0x8a6a4a }); hcyl(b, 0, 0.42, -0.45, 0.38, 2.2, 10, ice({ glow: 0.15 })); b.box(0, 0.74, -0.45, 2.0, 0.1, 0.5, { c: C.snow, skip: '' }); };
M['ramp:mRamp'] = (b) => ramp(b, { c: C.snowS, top: C.snow, side: C.ice }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.05, 0], [s * hw, h, -L]], 0.1, 5, ice({ glow: 0.4 })); });
// Poyezd: muzlagan ko'k poyezd (tomidan sumalaklar osilgan) va qor tozalovchi tez poyezd
function iceTrain(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1, prof = [[-1.08, 0.5], [1.08, 0.5], [1.1, 2.7], [0.9, 3.3], [-0.9, 3.3], [-1.1, 2.7]];
  b.extrude(prof, z1, z0, { c: 0x3a7ac0, gloss: 0.8, metal: 0.3 });
  for (const s of [-1, 1]) { b.box(s * 1.09, 2.0, zm, 0.04, 0.6, len - 1.4, { c: C.frost, glow: 0.35, gloss: 1, skip: '' }); b.box(s * 1.1, 1.0, zm, 0.03, 0.1, len - 0.5, { c: C.iceG, glow: 0.9, skip: '' }); }
  b.box(0, ROOF_Y - 0.08, zm, 2.0, 0.12, len - 0.6, { c: C.snow, skip: 'b' });
  for (let z = z0 - 0.8; z > z1 + 0.6; z -= 0.7) for (const s of [-1, 1]) { b.push(s * 1.1, 3.2, z); b.lathe(0, 0, 0, [[0.06, 0], [0.001, -0.35 - Math.abs(Math.sin(z * 3)) * 0.3]], 4, { c: C.frost, gloss: 1 }); b.pop(); }
  if (head) { b.box(0, 0.5, z0 + 0.2, 2.1, 2.6, 0.5, { c: 0x2a5a9a, gloss: 0.6 }); b.box(0, 2.2, z0 + 0.46, 1.5, 0.6, 0.04, { c: C.frost, glow: 0.5, gloss: 1, skip: '' }); for (const s of [-1, 1]) b.ball(s * 0.7, 1.2, z0 + 0.5, 0.16, 0.16, 0.08, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); }
}
function plow(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.box(0, 0.5, zm, 2.15, 2.85, len - 0.4, { c: C.orange, top: 0xffa060, gloss: 0.5 });
  for (let z = z0 - 1.2; z > z1 + 1; z -= 2.5) for (const s of [-1, 1]) b.box(s * 1.08, 1.7, z, 0.04, 0.8, 1.4, { c: 0xfff4d6, glow: 0.6, skip: '' });
  for (const s of [-1, 1]) b.box(s * 1.09, 0.9, zm, 0.03, 0.3, len - 0.6, { c: C.snow, skip: '' });
  if (head) { b.push(0, 0.05, z0 + 0.9); b.extrude([[-1.25, 0], [1.25, 0], [1.2, 1.3], [-1.2, 1.3]], -0.6, 0.6, { c: 0x5a6a7a, metal: 0.7, gloss: 0.6 }); b.pop(); for (const s of [-1, 1]) b.ball(s * 0.65, 2.6, z0 + 0.25, 0.15, 0.15, 0.08, { seg: 6, rows: 4, c: 0xffe080, glow: 1 }); b.box(0, 3.35, z0 - 1.5, 0.6, 0.25, 0.4, { c: 0xffb000, glow: 1 }); }
}
M['train:mIceTrain:head'] = (b) => iceTrain(b, true); M['train:mIceTrain:car'] = (b) => iceTrain(b, false);
M['train:mPlow:head'] = (b) => plow(b, true); M['train:mPlow:car'] = (b) => plow(b, false);
// Harakatlanuvchilar
M['block:mFall'] = (b, r) => { rock(b, 0, 1.2, -0.75, 0.95, 1.2, 0.75, ice({ glow: 0.25 }), 19); b.ball(0, 2.2, -0.75, 0.75, 0.35, 0.6, { seg: 9, rows: 4, c: C.snow }); };
M['low:mGrow'] = (b, r) => { cluster(b, r, 0, -0.05, -0.25, 6, 1.0, 0.2, ice({ glow: 0.4 })); };
M['low:mRoll'] = (b) => { b.ball(0, 0, 0, 0.6, 0.6, 0.6, { seg: 14, rows: 9, c: C.snowS, top: 0xffffff }); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.ball(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0, 0.12, 0.12, 0.12, { seg: 5, rows: 3, c: C.snow }); } };
// Maxsus bonus: Muzlatish — aylanuvchi qor parchasi
M['pick:w:muz'] = (b) => {
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.push(0, 0, 0, 0, 1, 0, a); b.box(0, 0.25, 0, 0.07, 0.5, 0.07, { c: C.frost, glow: 0.9, skip: '' }); for (const s of [-1, 1]) { b.push(0, 0.32, 0, 0, 1, 0, s * 0.8); b.box(0, 0.08, 0, 0.05, 0.16, 0.05, { c: C.iceG, glow: 1, skip: '' }); b.pop(); } b.pop(); }
  b.ball(0, 0, 0, 0.12, 0.12, 0.12, { seg: 8, rows: 5, c: C.iceG, glow: 1 });
};

const life = [
  { n: 10, move: 'drift', x: [10, 50], y: [1, 14], scale: [0.4, 1.0], spin: 0.8, speed: -3, amp: 1, build: (b) => crystal(b, 0, -0.6, 0, 1.2, 0.3, ice({ glow: 0.5 })) },
  { n: 6, move: 'walk', x: [8, 24], y: [-0.3, -0.3], scale: [0.8, 1.2], speed: 2, build: (b) => {
    b.ball(0, 0.55, 0, 0.32, 0.5, 0.3, { seg: 10, rows: 6, c: 0x1a2030, top: 0x2a3040 }); b.ball(0, 0.55, 0.12, 0.24, 0.4, 0.2, { seg: 8, rows: 5, c: 0xffffff });
    b.ball(0, 1.05, 0.02, 0.2, 0.2, 0.2, { seg: 8, rows: 5, c: 0x1a2030 }); b.ball(0, 1.02, 0.2, 0.06, 0.04, 0.1, { seg: 5, rows: 3, c: C.orange });
    for (const s of [-1, 1]) b.ball(s * 0.12, 0.04, 0.1, 0.1, 0.04, 0.14, { seg: 5, rows: 3, c: C.orange });
  } },
  { n: 4, move: 'fly', x: [20, 70], y: [12, 30], scale: [1, 1.4], speed: 10, build: (b) => { b.ball(0, 0, 0, 0.3, 0.28, 0.8, { seg: 8, rows: 5, c: 0xeaf6ff }); for (const s of [-1, 1]) { b.push(s * 0.2, 0.05, 0, 0, 1, 0, s * 0.2); b.box(s * 0.9, 0, 0, 1.8, 0.04, 0.5, { c: 0xd8ecff, skip: '' }); b.pop(); } } },
];

export default {
  people: false,
  sky: {
    top: '#14306e', mid: '#5a94dc', hor: '#c6e4fa', fog: '#a6c8e6', sun: '#f4fbff', sunI: 2.1, sky: '#9ccef8', gnd: '#c8dcf0', hemi: 1.2,
    night: 0.15, lamp: 1.2, stars: 0.25, cloud: '#f4f9ff', cloudA: 0.55, hill: '#6e98c8', city: '#5a84b4', snow: '#ffffff',
    dir: [-0.5, 0.45, 0.5], disc: [-0.35, 0.2, -1], near: 55, far: 175, envI: 0.9, haze: 0.7,
  },
  skyline(k) {
    k.range({ base: 50, amp: 60, freq: 4, rough: 1.2, snow: 75, seed: 13, sharp: 2.2 });
    for (let x = 0; x < k.W; x += k.r.range(180, 380)) { const h = k.r.range(40, 90); for (let i = 0; i < 3; i++) k.minaret(x + i * 14, h * (1 - i * 0.2), 5); }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { crystal(b, s * 7.6, -0.5, 0, 13, 1.1, ice({ glow: 0.35 })); crystal(b, s * 8.6, -0.5, 0.4, 7, 0.6, ice({ glow: 0.35 }), 0, s * 0.2); } },
  birds: [], motes: 'snow',
  models: M, track, backdrop(B) {
    B.glow({ dir: [0.3, 0.55, -1], size: 380, a: '#3affc8', b: '#0a2a5a', soft: 0.85 });
    B.glow({ dir: [-0.5, 0.6, -0.8], size: 300, a: '#8a6aff', b: '#0a1a4a', soft: 0.85, seed: 6 });
    B.planet({ dir: [0.65, 0.3, -0.7], dist: 320, r: 34, a: '#cfe8ff', b: '#7fb2e6', c: '#ffffff', glow: '#e0f0ff', bands: 4, light: [-0.6, 0.4, 0.6] });
  },
  life,
};
