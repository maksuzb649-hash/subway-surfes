import { CHUNK, LANE_X, PI, hcyl, zcyl, rock, crystal, ring, wideOf, spanOf, SPAN, ramp, carSpan } from '../kit.js';

// SATURN HALQALARI — kosmosdagi ulkan halqalar bo'ylab yugurish. Osmonning yarmini Saturn egallaydi,
// yo'l muz va tosh bo'laklaridan yasalgan platformalar ustida, pastda halqa tekisligi cho'zilib ketadi.

const C = { ice: 0xdfeefa, iceD: 0x9ab8d4, rock: 0x8a7a6a, rockL: 0xb8a88e, metal: 0x8a94a8, dark: 0x2a2e3e, amber: 0xe8b96a, warm: 0xfff1c9, cyan: 0x7fe0ff, red: 0xff5a4a };
const ROCKS = [[C.rock, C.rockL], [C.iceD, C.ice], [0xa89478, 0xd8c8a8]];

/** Halqa tekisligi: yo'l ostida, ikki tomonga ketgan chiziqli bantlar (har bo'lakda bir xil — cheksiz ko'rinadi) */
function ringPlane(b) {
  const bands = [0xd8c8a8, 0xbfae90, 0xe8dcc4, 0x9a8a70, 0xcfc0a2, 0xeee4d0];
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const x0 = 6 + i * 7; b.box(s * (x0 + 3.5), -7 - i * 0.05, -CHUNK / 2, 7, 0.05, CHUNK, { c: bands[i % bands.length], skip: '' }); }
}
function debris(b, r, n, x0, x1, y0, y1) { for (let i = 0; i < n; i++) { const [c, t] = r.pick(ROCKS), s = r.range(0.4, 2.2); rock(b, r.pick([-1, 1]) * r.range(x0, x1), r.range(y0, y1), -r.range(1, 39), s, s * r.range(0.6, 0.9), s * r.range(0.7, 1), { c, top: t }, r.int(1, 99)); } }

// ---------- Yo'l: muz-tosh plitalar, metall yo'naltiruvchilar ----------
function track(b, r, far) {
  b.box(0, -0.6, -CHUNK / 2, 9.0, 0.45, CHUNK, { c: 0x5a5448, top: 0x7a7060, skip: '' });
  for (const X of LANE_X) {
    for (let t = 0; t < CHUNK; t += far ? 8 : 4) { const [c, top] = ROCKS[(Math.abs(Math.round(X)) + Math.round(t / 4)) % ROCKS.length]; b.box(X, -0.2, -t - 2, 2.3, 0.08, far ? 7.8 : 3.8, { c, top, skip: 'b' }); }
    for (const s of [-1, 1]) b.box(X + s * 1.22, -0.14, -CHUNK / 2, 0.08, 0.06, CHUNK, { c: C.metal, metal: 0.8, gloss: 0.6, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.4, -0.35, -CHUNK / 2, 0.4, 0.4, CHUNK, { c: C.dark, metal: 0.7, skip: 'b' }); b.box(s * 4.4, 0.05, -CHUNK / 2, 0.1, 0.05, CHUNK, { c: C.amber, glow: 0.8, skip: '' }); }
  if (far) return;
  for (let t = 0; t < CHUNK; t += 10) for (const s of [-1, 1]) b.tube([[s * 4.2, -0.7, -t], [s * 1.5, -3.2, -t - 5], [s * 4.2, -0.7, -t - 10]], 0.08, 4, { c: C.metal, metal: 0.7 });
}

// ---------- Manzara ----------
function platformStation(b, r, x, y, z, k = 1) {
  b.cyl(x, y, z, 6 * k, 6.5 * k, 1.2, 12, { c: C.metal, top: 0xb8c0d0, metal: 0.6, gloss: 0.5 });
  b.ball(x, y + 1.2, z, 3 * k, 2 * k, 3 * k, { seg: 14, rows: 7, c: C.ice, gloss: 0.8, glow: 0.05 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.ball(x + Math.cos(a) * 5.6 * k, y + 1.3, z + Math.sin(a) * 5.6 * k, 0.25, 0.25, 0.25, { seg: 6, rows: 4, c: i % 2 ? C.amber : C.cyan, glow: 1 }); }
  b.cyl(x, y + 3, z, 0.1, 0.05, 6 * k, 5, { c: C.metal }); b.ball(x, y + 3 + 6 * k, z, 0.3, 0.3, 0.3, { seg: 6, rows: 4, c: C.red, glow: 1 });
  for (const s of [-1, 1]) b.box(x + s * 8 * k, y + 0.6, z, 5 * k, 0.08, 2.4 * k, { c: 0x2a44a8, top: 0x4a6cff, topGlow: 0.15, skip: '' });
}
function bigChunk(b, r, x, y, z, s, iceOn) { const [c, t] = iceOn ? ROCKS[1] : ROCKS[0]; rock(b, x, y, z, s, s * 0.7, s * 0.9, { c, top: t }, r.int(1, 99)); if (iceOn) for (let i = 0; i < 4; i++) crystal(b, x + r.range(-s, s) * 0.5, y + s * 0.5, z + r.range(-s, s) * 0.4, s * r.range(0.3, 0.6), s * 0.08, { c: C.ice, glow: 0.3, gloss: 1 }, r.range(-0.4, 0.4), r.range(-0.4, 0.4)); }

const A = [
  function* (b, r) { ringPlane(b); yield; debris(b, r, 10, 8, 40, -5, 6); yield; bigChunk(b, r, -26, 3, -20, 7, true); yield; },
  function* (b, r) { ringPlane(b); yield; debris(b, r, 8, 10, 50, -6, 10); bigChunk(b, r, 28, -1, -14, 6, false); yield; },
];
const B = [
  function* (b, r) { ringPlane(b); yield; platformStation(b, r, -28, -2, -20, 1); yield; debris(b, r, 6, 12, 40, -4, 6); yield; },
  function* (b, r) { ringPlane(b); yield; platformStation(b, r, 32, 2, -24, 1.2); yield; bigChunk(b, r, -22, 4, -12, 5, true); debris(b, r, 4, 10, 30, -3, 5); yield; },
];
const Cc = [
  function* (b, r) { ringPlane(b); yield; for (let i = 0; i < 18; i++) { const [c, t] = r.pick(ROCKS), s = r.range(0.2, 0.7); rock(b, r.pick([-1, 1]) * r.range(6, 16), r.range(-1, 4), -r.range(1, 39), s, s, s, { c, top: t }, i + 5); } yield; },
  function* (b, r) { ringPlane(b); yield; bigChunk(b, r, -30, -2, -26, 10, true); bigChunk(b, r, 34, 6, -10, 8, false); yield; },
];
/** Platformalar orasidagi ferma ko'prik */
const BRIDGE = [
  function* (b, r) {
    ringPlane(b); yield;
    for (const s of [-1, 1]) {
      for (const y of [-0.8, 3.5]) b.box(s * 4.9, y, -CHUNK / 2, 0.3, 0.3, CHUNK, { c: C.metal, metal: 0.7, gloss: 0.5, skip: '' });
      for (let t = 0; t < CHUNK; t += 4) { b.box(s * 4.9, -0.8, -t, 0.2, 4.6, 0.2, { c: C.metal, metal: 0.7 }); b.tube([[s * 4.9, -0.8, -t], [s * 4.9, 3.5, -t - 4]], 0.07, 4, { c: C.metal }); }
      for (let t = 2; t < CHUNK; t += 8) b.ball(s * 4.9, 3.9, -t, 0.18, 0.18, 0.18, { seg: 6, rows: 4, c: C.amber, glow: 1 });
    }
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:rIce'] = (b, r) => { rock(b, 0, 0.4, -0.25, 1.0, 0.5, 0.42, { c: C.iceD, top: C.ice, flat: 1, gloss: 0.9, glow: 0.08 }, 12); for (let i = 0; i < 3; i++) crystal(b, r.range(-0.6, 0.6), 0.5, -0.25, 0.45, 0.1, { c: C.ice, glow: 0.35, gloss: 1 }, r.range(-0.3, 0.3), r.range(-0.3, 0.3)); };
M['low:rRock'] = (b) => { rock(b, -0.45, 0.38, -0.25, 0.62, 0.48, 0.4, { c: C.rock, top: C.rockL, flat: 1 }, 14); rock(b, 0.5, 0.3, -0.27, 0.5, 0.38, 0.38, { c: 0xa89478, top: 0xd8c8a8, flat: 1 }, 18); };
const truss = (b, w) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.15), 0, -0.25, 0.3, 3.2, 0.3, { c: C.metal, metal: 0.7, gloss: 0.5 }); b.ball(s * (w / 2 - 0.15), 3.3, -0.25, 0.16, 0.16, 0.16, { seg: 6, rows: 4, c: C.amber, glow: 1 }); }
  for (const y of [1.3, 2.9]) b.box(0, y, -0.25, w, 0.2, 0.3, { c: C.metal, metal: 0.7, gloss: 0.5, skip: '' });
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.5; x += 0.8) b.tube([[x, 1.4, -0.25], [x + 0.4, 2.85, -0.25], [x + 0.8, 1.4, -0.25]], 0.05, 4, { c: C.metal });
  b.box(0, 1.55, -0.1, w - 0.4, 0.08, 0.02, { c: C.amber, glow: 1, skip: '' });
};
M['high:rTruss'] = spanOf(truss, SPAN.high); M['wideHigh:rTrussW'] = spanOf(truss, SPAN.wideHigh); M['gantry:rGantry'] = spanOf(truss, SPAN.gantry);
M['wideLow:rIceW'] = wideOf(M['low:rIce']);
M['mid:rBar'] = (b) => { hcyl(b, 0, 1.2, -0.15, 0.13, 2.3, 10, { c: C.metal, metal: 0.8, gloss: 0.7 }); for (const x of [-0.6, 0, 0.6]) hcyl(b, x, 1.2, -0.15, 0.15, 0.1, 10, { c: C.amber, glow: 1 }); for (const s of [-1, 1]) b.box(s * 1.15, 0, -0.15, 0.16, 1.35, 0.16, { c: C.dark, metal: 0.6 }); };
M['block:rBoulder'] = (b, r) => { rock(b, 0, 1.2, -0.75, 1.0, 1.25, 0.78, { c: C.rock, top: C.rockL }, 27); for (let i = 0; i < 4; i++) crystal(b, r.range(-0.5, 0.5), 2.0, -0.75 + r.range(-0.3, 0.3), 0.5, 0.1, { c: C.ice, glow: 0.3, gloss: 1 }, r.range(-0.4, 0.4), r.range(-0.4, 0.4)); };
M['block:rModule'] = (b) => { zcyl(b, 0, 1.2, -0.75, 0.95, 1.4, 14, { c: C.ice, gloss: 0.7 }); b.box(0, 0, -0.75, 1.6, 0.3, 1.2, { c: C.dark }); for (const s of [-1, 1]) ring(b, 0, 1.2, -0.75 + s * 0.6, 0.97, 0.06, { c: C.amber, glow: 0.8 }, 'z', 18); b.box(0, 1.5, 0.0, 0.5, 0.3, 0.04, { c: C.cyan, glow: 1, skip: '' }); b.cyl(0, 2.15, -0.75, 0.05, 0.03, 0.6, 5, { c: C.metal }); };
M['cart:rProbe'] = (b) => { b.box(0, 0.3, -1.2, 1.6, 0.5, 2.2, { c: 0xd8c070, gloss: 0.6, metal: 0.5 }); b.ball(0, 0.8, -0.6, 0.35, 0.25, 0.35, { seg: 10, rows: 5, c: C.metal, metal: 0.7 }); b.cyl(0.4, 0.8, -1.8, 0.03, 0.03, 1, 4, { c: C.metal }); b.disc(0.4, 1.8, -1.8, 0.35, 12, { c: C.ice }); for (const z of [-0.4, -2.0]) for (const s of [-1, 1]) { b.push(s * 0.85, 0.22, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.22, 0.22, 0.14, 10, { c: C.dark }); b.pop(); } };
M['pit:rGap'] = (b, r) => { b.box(0, -0.04, -0.8, 2.2, 0.05, 1.6, { c: 0x030308, skip: '' }); b.box(0, -0.03, -0.8, 2.0, 0.02, 0.3, { c: 0xcfc0a2, skip: '' }); for (let i = 0; i < 8; i++) b.ball(r.range(-0.9, 0.9), -0.02, -r.range(0.2, 1.4), 0.02, 0.02, 0.02, { seg: 4, rows: 2, c: 0xffffff, glow: 1 }); for (const z of [0.05, -1.65]) b.box(0, 0, z, 2.3, 0.1, 0.14, { c: C.amber, glow: 0.8, skip: '' }); };
M['log:rStrut'] = (b) => { for (const zz of [-0.25, -0.65]) hcyl(b, 0, 0.3, zz, 0.12, 2.3, 8, { c: C.metal, metal: 0.8, gloss: 0.6 }); for (let x = -1; x <= 1; x += 0.5) b.box(x, 0.2, -0.45, 0.1, 0.2, 0.5, { c: C.dark }); b.ball(0.95, 0.6, -0.45, 0.1, 0.1, 0.1, { seg: 5, rows: 3, c: C.red, glow: 1 }); };
M['ramp:rRamp'] = (b) => ramp(b, { c: C.dark, top: 0x5a6070, side: C.metal, metal: 0.6, gloss: 0.5 }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.06, 0], [s * hw, h + 0.04, -L]], 0.06, 4, { c: C.amber, glow: 1 }); });
// Poyezd: muz tashuvchi barja va dumli kometa-barja
function barge(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.box(0, 0.45, zm, 2.15, 1.0, len - 0.3, { c: C.dark, metal: 0.6, gloss: 0.4 });
  for (let z = z0 - 1.6; z > z1 + 1; z -= 3.1) { b.box(0, 1.45, z, 1.9, 1.85, 2.6, { c: C.iceD, top: C.ice, gloss: 0.9, glow: 0.08 }); }
  for (const s of [-1, 1]) b.box(s * 1.09, 0.95, zm, 0.03, 0.1, len - 0.5, { c: C.amber, glow: 1, skip: '' });
  if (head) { b.box(0, 0.45, z0 + 0.1, 2.15, 2.9, 1.2, { c: 0xd8c070, metal: 0.5, gloss: 0.6 }); b.box(0, 2.6, z0 + 0.72, 1.6, 0.5, 0.04, { c: C.cyan, glow: 0.8, skip: '' }); for (const s of [-1, 1]) b.ball(s * 0.7, 1.4, z0 + 0.72, 0.16, 0.16, 0.08, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); }
}
function comet(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.extrude([[-1.0, 0.6], [1.0, 0.6], [1.1, 2.0], [0.7, 3.34], [-0.7, 3.34], [-1.1, 2.0]], z1, z0, { c: C.ice, gloss: 0.9, glow: 0.1 });
  for (const s of [-1, 1]) b.box(s * 1.08, 1.6, zm, 0.04, 0.3, len - 0.4, { c: C.cyan, glow: 1, skip: '' });
  if (head) { b.ball(0, 1.95, z0 + 0.3, 1.2, 1.4, 1.2, { seg: 14, rows: 8, c: C.ice, top: 0xffffff, glow: 0.5 }); b.ball(0, 1.95, z0 + 0.6, 0.8, 0.9, 0.8, { seg: 10, rows: 6, c: 0xffffff, glow: 1 }); }
  else for (let i = 0; i < 5; i++) b.ball(0, 3.4, z1 + 1 + i * 2.4, 0.5 - i * 0.05, 0.2, 1.0, { seg: 8, rows: 4, c: C.cyan, glow: 0.8 });
}
M['train:rBarge:head'] = (b) => barge(b, true); M['train:rBarge:car'] = (b) => barge(b, false);
M['train:rComet:head'] = (b) => comet(b, true); M['train:rComet:car'] = (b) => comet(b, false);
// Harakatlanuvchilar: aylanuvchi halqa bo'lagi, tushadigan muz tog'i, dumalovchi tosh
M['high:rSpin'] = (b) => { b.box(0, -0.35, -0.25, 2.2, 0.7, 0.35, { c: C.rock, top: C.rockL }); for (const s of [-1, 1]) rock(b, s * 1.0, 0, -0.25, 0.45, 0.5, 0.35, { c: C.iceD, top: C.ice, glow: 0.1 }, s > 0 ? 3 : 7); b.box(0, -0.05, -0.05, 1.6, 0.08, 0.02, { c: C.amber, glow: 1, skip: '' }); };
M['block:rFall'] = (b, r) => { rock(b, 0, 1.2, -0.75, 0.95, 1.2, 0.75, { c: C.iceD, top: C.ice, gloss: 0.9, glow: 0.1 }, 33); for (let i = 0; i < 3; i++) crystal(b, r.range(-0.4, 0.4), 2.0, -0.75, 0.6, 0.12, { c: 0xffffff, glow: 0.5 }, r.range(-0.3, 0.3), r.range(-0.3, 0.3)); };
M['low:rRoll'] = (b) => rock(b, 0, 0, 0, 0.55, 0.55, 0.55, { c: C.rock, top: C.rockL }, 23);
// Maxsus bonus: Halqa magniti — halqali magnit
M['pick:w:saturn'] = (b) => { b.ball(0, 0, 0, 0.26, 0.26, 0.26, { seg: 12, rows: 8, c: C.amber, top: C.warm, glow: 0.5 }); ring(b, 0, 0, 0, 0.5, 0.06, { c: 0xe8dcc4, glow: 0.9 }, 'y', 28); ring(b, 0, 0, 0, 0.62, 0.03, { c: C.cyan, glow: 1 }, 'y', 28); };

const life = [
  { n: 16, move: 'drift', x: [8, 60], y: [-5, 20], scale: [0.5, 2.5], spin: 0.5, speed: -2, build: (b, r) => { const [c, t] = r.pick(ROCKS); rock(b, 0, 0, 0, 1, 0.8, 0.9, { c, top: t }, r.int(1, 60)); } },
  { n: 4, move: 'fly', x: [40, 110], y: [25, 60], scale: [1, 1.8], speed: 40, build: (b) => { b.ball(0, 0, 3, 0.8, 0.8, 0.8, { seg: 8, rows: 5, c: 0xffffff, glow: 1 }); b.lathe(0, 0, 0, [[0.001, -8], [0.6, 0], [0.001, 3]], 8, { c: C.cyan, glow: 0.6 }); } },
  { n: 4, move: 'spin', x: [20, 50], y: [6, 18], scale: [1, 1.6], spin: 0.4, build: (b) => { b.cyl(0, -0.4, 0, 0.6, 0.6, 0.8, 10, { c: 0xd8c070, metal: 0.6 }); b.disc(0, 0.6, 0, 1.2, 14, { c: C.ice }); b.cyl(0, 0.4, 0, 0.05, 0.05, 0.2, 4, { c: C.metal }); } },
];

export default {
  people: false,
  sky: {
    top: '#02030b', mid: '#080b20', hor: '#24203c', fog: '#0c0a1a', sun: '#fff1d6', sunI: 3.0, sky: '#d8c8a8', gnd: '#2a2418', hemi: 0.9,
    night: 0.35, lamp: 1.2, stars: 1.0, cloud: '#2a2440', cloudA: 0, hill: '#1a1828', city: '#121020', snow: '#ffffff',
    dir: [-0.7, 0.45, 0.35], disc: [-0.7, 0.2, -0.9], near: 60, far: 180, envI: 0.6, haze: 0.1,
  },
  skyline() {},
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: BRIDGE },
  gate(b) { for (const s of [-1, 1]) { b.box(s * 7.6, -0.6, 0, 0.9, 12, 0.9, { c: C.metal, metal: 0.7, gloss: 0.5 }); for (let y = 1; y < 11; y += 2) b.box(s * 7.6, y, 0, 0.95, 0.15, 0.95, { c: C.amber, glow: 1, skip: '' }); b.ball(s * 7.6, 11.8, 0, 0.7, 0.7, 0.7, { seg: 10, rows: 6, c: C.ice, glow: 0.6 }); } },
  birds: [], motes: 'ice',
  models: M, track, backdrop(B) {
    B.stars({ n: 1600 });
    B.planet({ dir: [0.45, 0.2, -0.87], dist: 330, r: 120, a: '#e8c88a', b: '#b8905a', c: '#fff1d0', glow: '#ffe0a8', bands: 14, light: [-0.7, 0.45, 0.35], spin: 0.004, ring: { inner: 1.25, outer: 2.35, a: '#e8dcc4', b: '#9a8a70', tiltX: -0.18, tiltY: 0.12, tiltZ: 0.16 } });
    B.planet({ dir: [-0.6, 0.5, -0.6], dist: 300, r: 9, rock: 1, a: '#d8d0c0', b: '#8a8478', c: '#ffffff', glow: '#f0e8d8' });
    B.planet({ dir: [-0.9, 0.2, -0.3], dist: 310, r: 5, rock: 1, a: '#c8a878', b: '#7a6448', c: '#f0e0c0' });
  },
  life,
};
