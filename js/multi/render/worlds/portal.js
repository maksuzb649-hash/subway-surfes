import { CHUNK, LANE_X, ROOF_Y, PI, hcyl, crystal, cluster, ring, wideOf, spanOf, SPAN, ramp, carSpan } from '../kit.js';

// PORTAL DUNYOSI — rang-barang portallar orqali boshqa olamlarga o'tish: turli rangdagi portallar, fazoviy tunnellar,
// o'zgaruvchan landshaft (suzuvchi kublar, piramidalar, teskari orollar), fantastik yo'llar. Yo'l ustida ham
// kichik portal-darvozalar bor — o'yinchi ular orqali yugurib o'tadi.

const C = { void: 0x0a0620, plate: 0x1a1240, teal: 0x4dffb4, violet: 0xb45cff, pink: 0xff5ad8, gold: 0xffd24a, blue: 0x4a8aff, white: 0xf0f0ff, stone: 0x3a3060, stoneL: 0x5a4a8a };
const COLS = [C.teal, C.violet, C.pink, C.gold, C.blue];

/** Portal halqasi: ramka va ichida nurli parda (ko'ndalang yoki burilgan) */
function portal(b, x, y, z, R, col, ry = 0, open = false) {
  b.push(x, y, z, ry);
  ring(b, 0, 0, 0, R, R * 0.09, { c: C.white, metal: 0.6, gloss: 0.7, tseg: 6 }, 'z', 32);
  ring(b, 0, 0, 0, R * 0.9, R * 0.04, { c: col, glow: 1 }, 'z', 32);
  if (!open) { b.push(0, 0, 0, 0, 1, PI / 2); b.disc(0, 0, 0, R * 0.86, 24, { c: col, glow: 0.45 }); b.disc(0, -0.01, 0, R * 0.86, 24, { c: col, glow: 0.45, down: true }); b.pop(); }
  b.pop();
}
function island(b, r, x, y, z, R, top) {
  b.lathe(x, y - R * 1.2, z, [[0.001, 0, C.stone], [R * 0.5, R * 0.5, C.stone], [R, R * 1.2, C.stoneL]], 6, { hard: true });
  b.disc(x, y, z, R, 6, { c: 0x3a6a5a });
  top?.(x, y, z);
}
function floatingCube(b, x, y, z, s, col) { b.push(x, y, z, s * 0.7, 1, 0.6, 0.4); b.box(0, -s / 2, 0, s, s, s, { c: C.plate, top: C.stoneL, gloss: 0.8, skip: '' }); for (const e of [-1, 1]) b.box(0, -s / 2 + (e > 0 ? s : 0) - 0.05, 0, s * 1.02, 0.1, s * 1.02, { c: col, glow: 1, skip: '' }); b.pop(); }
function pyramid(b, x, y, z, s, col, down = false) { b.push(x, y, z, PI / 4, 1, down ? PI : 0); b.lathe(0, 0, 0, [[s, 0], [0.001, s * 1.3]], 4, { c: C.stone, top: col, hard: true }); b.pop(); b.ball(x, y + (down ? -s * 1.35 : s * 1.35), z, s * 0.12, s * 0.12, s * 0.12, { seg: 6, rows: 4, c: col, glow: 1 }); }

// ---------- Yo'l: nurli kristall panellar, har yo'lak o'z rangida ----------
function track(b, r, far) {
  b.box(0, -0.5, -CHUNK / 2, 9.0, 0.4, CHUNK, { c: C.void, top: C.plate, skip: '', gloss: 0.8 });
  for (const [i, X] of LANE_X.entries()) {
    const col = [C.teal, C.violet, C.pink][i];
    for (let t = 0; t < CHUNK; t += far ? 4 : 2) b.box(X, -0.14, -t - (far ? 2 : 1), 2.25, 0.06, far ? 3.8 : 1.86, { c: 0x120c30, top: 0x2a1e5a, gloss: 0.9, skip: 'b' });
    for (const s of [-1, 1]) b.box(X + s * 1.18, -0.12, -CHUNK / 2, 0.06, 0.04, CHUNK, { c: col, glow: 1, skip: 'b' });
  }
  for (const s of [-1, 1]) { b.box(s * 4.35, -0.3, -CHUNK / 2, 0.4, 0.5, CHUNK, { c: C.stone, top: C.stoneL, skip: 'b' }); if (!far) for (let t = 5; t < CHUNK; t += 10) crystal(b, s * 4.35, 0.2, -t, 1.3, 0.2, { c: COLS[(t / 10 | 0) % COLS.length], glow: 0.9 }); }
}

// ---------- Manzara ----------
const A = [
  function* (b, r) { for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; island(b, r, s * r.range(14, 34), r.range(-6, 6), -r.range(4, 36), r.range(4, 7), (x, y, z) => portal(b, x, y + 4.5, z, 3.6, r.pick(COLS), s * 0.6)); } yield; for (let i = 0; i < 6; i++) floatingCube(b, r.pick([-1, 1]) * r.range(12, 50), r.range(2, 24), -r.range(2, 38), r.range(1, 4), r.pick(COLS)); yield; },
  function* (b, r) { portal(b, 0, 3.0, -20, 7.2, r.pick(COLS), 0, true); yield; for (let i = 0; i < 4; i++) pyramid(b, r.pick([-1, 1]) * r.range(14, 40), r.range(-8, 4), -r.range(4, 36), r.range(2, 5), r.pick(COLS), r.chance(0.4)); yield; },
];
const B = [
  function* (b, r) {          // o'zgaruvchan landshaft: turli balandlikdagi ustunlar va teskari orollar
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const h = r.range(2, 14), x = s * r.range(9, 26); b.box(x, -8, -r.range(2, 38), r.range(2, 4), h + 8, r.range(2, 4), { c: C.plate, top: r.pick(COLS), gloss: 0.8, topGlow: 0.6 }); }
    yield;
    for (let i = 0; i < 2; i++) island(b, r, r.pick([-1, 1]) * r.range(24, 40), r.range(14, 24), -r.range(8, 32), r.range(5, 8));
    yield;
  },
  function* (b, r) { for (let i = 0; i < 8; i++) floatingCube(b, r.pick([-1, 1]) * r.range(10, 40), r.range(0, 20), -r.range(2, 38), r.range(1.5, 5), r.pick(COLS)); yield; portal(b, 0, 3.0, -28, 7.2, r.pick(COLS), 0, true); yield; },
];
const Cc = [
  function* (b, r) { for (const s of [-1, 1]) cluster(b, r, s * r.range(12, 18), -1, -r.range(8, 32), 7, r.range(5, 9), 0.8, { c: r.pick(COLS), glow: 0.85 }); yield; for (let i = 0; i < 3; i++) portal(b, r.pick([-1, 1]) * r.range(16, 30), r.range(4, 14), -r.range(4, 36), r.range(2, 4), r.pick(COLS), r.range(-1, 1)); yield; },
  function* (b, r) { island(b, r, -26, 6, -20, 9, (x, y, z) => { portal(b, x, y + 6, z, 5, C.teal, 0.5); cluster(b, r, x + 4, y, z - 3, 4, 3, 0.4, { c: C.pink, glow: 0.9 }); }); yield; island(b, r, 30, 12, -14, 6); yield; },
];
/** Fazoviy tunnel: aylanib boruvchi kvadrat ramkalar, har biri boshqa rangda */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2, i = 0; t < CHUNK; t += 3.5, i++) {
      const a = i * 0.26, R = 9.5, pts = [];
      for (let k = 0; k <= 4; k++) { const q = a + PI / 4 + k * PI / 2; pts.push([Math.cos(q) * R, 3 + Math.sin(q) * R, -t]); }
      b.tube(pts, 0.22, 4, { c: COLS[i % COLS.length], glow: 1 });
    }
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:pShard'] = (b, r) => { b.box(0, 0, -0.25, 2.0, 0.12, 0.45, { c: C.stone, top: C.stoneL }); for (let i = 0; i < 6; i++) crystal(b, -0.8 + i * 0.32, 0.1, -0.25, r.range(0.6, 0.85), 0.12, { c: COLS[i % 3], glow: 0.9 }, r.range(-0.2, 0.2), r.range(-0.25, 0.25)); };
M['low:pCube'] = (b) => { b.push(0, 0.48, -0.25, PI / 4, 1, 0.5, 0); b.box(0, -0.4, 0, 0.8, 0.8, 0.8, { c: C.plate, gloss: 0.9, skip: '' }); b.pop(); for (const x of [-0.75, 0.75]) b.ball(x, 0.2, -0.25, 0.2, 0.2, 0.2, { seg: 8, rows: 5, c: C.teal, glow: 1 }); ring(b, 0, 0.48, -0.25, 0.7, 0.04, { c: C.pink, glow: 1 }, 'y', 20); };
const frame = (b, w) => {
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 0.15), 0, -0.25, 0.3, 3.2, 0.34, { c: C.white, metal: 0.6, gloss: 0.7 }); b.box(s * (w / 2 - 0.15), 0.2, -0.06, 0.06, 2.9, 0.02, { c: C.teal, glow: 1, skip: '' }); }
  b.box(0, 2.9, -0.25, w, 0.32, 0.36, { c: C.white, metal: 0.6, gloss: 0.7 });
  b.box(0, 1.22, -0.25, w - 0.32, 1.66, 0.03, { c: C.violet, glow: 0.5, skip: '' });
  for (let i = 0; i < 5; i++) b.box(0, 1.35 + i * 0.32, -0.22, (w - 0.5) * (1 - i * 0.12), 0.04, 0.02, { c: C.pink, glow: 1, skip: '' });
};
M['high:pFrame'] = spanOf(frame, SPAN.high); M['wideHigh:pFrameW'] = spanOf(frame, SPAN.wideHigh); M['gantry:pGantry'] = spanOf(frame, SPAN.gantry);
M['wideLow:pShardW'] = wideOf(M['low:pShard']);
M['mid:pHalo'] = (b) => { b.box(0, 1.12, -0.15, 2.2, 0.18, 0.14, { c: C.teal, glow: 1, skip: '' }); for (const s of [-1, 1]) { ring(b, s * 1.12, 1.2, -0.15, 0.3, 0.06, { c: C.white, metal: 0.6 }, 'z', 14); b.cyl(s * 1.12, 0, -0.15, 0.06, 0.06, 0.9, 5, { c: C.white }); } };
M['block:pMonolith'] = (b) => { b.box(0, 0, -0.75, 1.5, 2.6, 0.9, { c: 0x07050f, gloss: 1 }); for (const y of [0.5, 1.2, 1.9]) b.box(0, y, -0.29, 1.1, 0.05, 0.02, { c: C.gold, glow: 1, skip: '' }); b.box(0, 2.3, -0.29, 0.3, 0.3, 0.02, { c: C.teal, glow: 1, skip: '' }); };
M['block:pGateBox'] = (b) => { b.box(0, 0, -0.75, 1.9, 0.3, 1.4, { c: C.stone, top: C.stoneL }); portal(b, 0, 1.45, -0.75, 1.1, C.pink); for (const s of [-1, 1]) b.box(s * 0.9, 0.3, -0.75, 0.16, 2.3, 0.3, { c: C.white, metal: 0.6 }); };
M['cart:pCart'] = (b, r) => { b.box(0, 0.3, -1.2, 1.7, 0.4, 2.2, { c: C.white, metal: 0.5, gloss: 0.7 }); cluster(b, r, 0, 0.7, -1.2, 5, 0.9, 0.22, { c: C.violet, glow: 0.9 }); for (const z of [-0.4, -2.0]) for (const s of [-1, 1]) { b.push(s * 0.88, 0.2, z, 0, 1, 0, -s * PI / 2); b.cyl(0, 0, 0, 0.2, 0.2, 0.1, 10, { c: C.plate, top: C.teal, topGlow: 0.8 }); b.pop(); } };
M['pit:pRift'] = (b, r) => { b.box(0, -0.04, -0.8, 2.2, 0.05, 1.6, { c: 0x04020c, skip: '' }); for (let i = 0; i < 3; i++) b.box(r.range(-0.6, 0.6), -0.01, -0.8, 0.04, 0.02, 1.5, { c: r.pick(COLS), glow: 1, skip: '' }); b.ball(0, -0.02, -0.8, 0.7, 0.03, 0.6, { seg: 10, rows: 3, c: C.violet, glow: 0.7 }); for (const z of [0.04, -1.64]) b.box(0, 0, z, 2.25, 0.1, 0.12, { c: C.teal, glow: 1, skip: '' }); };
M['log:pBar'] = (b) => { hcyl(b, 0, 0.35, -0.45, 0.2, 2.3, 10, { c: C.gold, glow: 1 }); for (const s of [-1, 1]) { b.box(s * 1.05, 0, -0.45, 0.3, 0.75, 0.5, { c: C.white, metal: 0.6 }); b.ball(s * 1.05, 0.85, -0.45, 0.12, 0.12, 0.12, { seg: 6, rows: 4, c: C.pink, glow: 1 }); } };
M['ramp:pRamp'] = (b) => ramp(b, { c: C.void, top: 0x1e1448, side: C.stone, gloss: 0.8 }, (bb, hw, L, h) => { for (let i = 1; i < 8; i++) { const t = i / 8; bb.push(0, h * t + 0.03, -L * t, 0, 1, Math.atan2(h, L)); bb.box(0, 0, 0, 2.0, 0.02, 0.08, { c: COLS[i % 3], glow: 1, skip: '' }); bb.pop(); } });
// Poyezd: prizma poyezd (uchburchak kesim, rangli qirralar) va warp poyezd (nur halqalari bilan)
function prism(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1;
  b.extrude([[-1.1, 0.5], [1.1, 0.5], [1.1, 1.0], [0.45, 3.34], [-0.45, 3.34], [-1.1, 1.0]], z1, z0, { c: 0xd8d0ff, gloss: 0.9, glow: 0.05 });
  for (const s of [-1, 1]) { b.box(s * 0.82, 2.15, zm, 0.04, 0.1, len - 0.6, { c: s < 0 ? C.teal : C.pink, glow: 1, skip: '' }); }
  b.box(0, ROOF_Y - 0.02, zm, 0.85, 0.05, len - 0.8, { c: C.gold, glow: 0.6, skip: 'b' });
  if (head) { b.extrude([[-1.1, 0.5], [1.1, 0.5], [1.1, 1.0], [0.45, 3.34], [-0.45, 3.34], [-1.1, 1.0]], z0 - 0.01, z0 + 0.02, { c: 0x2a1e5a }); portal(b, 0, 1.9, z0 + 0.05, 0.7, C.teal); }
}
function warp(b, head) {
  const [z0, z1] = carSpan(head);
  b.extrude([[-1.05, 0.6], [1.05, 0.6], [1.1, 2.6], [0.7, 3.34], [-0.7, 3.34], [-1.1, 2.6]], z1, z0, { c: 0x16103a, gloss: 1, metal: 0.4 });
  for (let z = z0 - 1; z > z1 + 0.5; z -= 2.2) ring(b, 0, 1.95, z, 1.18, 0.07, { c: COLS[Math.abs(Math.round(z)) % COLS.length], glow: 1 }, 'z', 20);
  if (head) { b.push(0, 1.9, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.2, 0], [0.8, 1.2], [0.2, 2.0], [0.001, 2.1]], 10, { c: 0x16103a, gloss: 1, metal: 0.4 }); b.pop(); b.ball(0, 1.9, z0 + 2.0, 0.3, 0.3, 0.3, { seg: 8, rows: 5, c: C.white, glow: 1 }); }
}
M['train:pPrism:head'] = (b) => prism(b, true); M['train:pPrism:car'] = (b) => prism(b, false);
M['train:pWarp:head'] = (b) => warp(b, true); M['train:pWarp:car'] = (b) => warp(b, false);
// Harakatlanuvchilar: yerdan ko'tariladigan monolit, tebranadigan kristall mayatnik, yumalab keladigan kub
M['block:pRise'] = (b) => { b.box(0, 0, -0.75, 1.6, 2.6, 1.0, { c: 0x07050f, gloss: 1 }); for (let i = 0; i < 4; i++) b.box(0, 0.4 + i * 0.6, -0.24, 1.2, 0.06, 0.02, { c: COLS[i], glow: 1, skip: '' }); };
M['block:pSwing'] = (b) => { b.tube([[0, 0, -0.75], [0, -6.4, -0.75]], 0.06, 4, { c: C.white }); b.push(0, -6.4, -0.75); b.lathe(0, 0, 0, [[0.001, 0], [0.95, -0.9], [0.9, -1.7], [0.001, -2.7]], 6, { c: C.violet, glow: 0.7, hard: true }); b.pop(); };
M['low:pRoll'] = (b) => { b.box(0, -0.45, 0, 0.9, 0.9, 0.9, { c: C.plate, top: C.stoneL, gloss: 0.9, skip: '' }); for (const e of [-1, 1]) { b.box(0, e * 0.45 - 0.02, 0, 0.92, 0.04, 0.92, { c: C.teal, glow: 1, skip: '' }); b.box(e * 0.45, -0.45, 0, 0.04, 0.92, 0.92, { c: C.pink, glow: 1, skip: '' }); } };
// Maxsus bonus: Portal sakrash — kichik aylanuvchi portal
M['pick:w:portal'] = (b) => { ring(b, 0, 0, 0, 0.42, 0.07, { c: C.white, glow: 0.6, metal: 0.6 }, 'z', 28); ring(b, 0, 0, 0, 0.34, 0.04, { c: C.teal, glow: 1 }, 'z', 28); b.push(0, 0, 0, 0, 1, PI / 2); b.disc(0, 0, 0, 0.32, 20, { c: C.violet, glow: 0.8 }); b.disc(0, -0.01, 0, 0.32, 20, { c: C.violet, glow: 0.8, down: true }); b.pop(); };

const life = [
  { n: 8, move: 'spin', axis: 'z', x: [12, 45], y: [4, 20], scale: [0.8, 2], spin: 1.2, build: (b) => portal(b, 0, 0, 0, 1.5, C.teal) },
  { n: 6, move: 'spin', axis: 'z', x: [15, 50], y: [6, 24], scale: [0.8, 2], spin: -0.9, build: (b) => portal(b, 0, 0, 0, 1.3, C.pink) },
  { n: 10, move: 'drift', x: [10, 60], y: [0, 26], scale: [0.8, 2.5], spin: 0.5, speed: -1, build: (b) => floatingCube(b, 0, 0, 0, 1, C.gold) },
  { n: 10, move: 'bob', x: [6, 18], y: [3, 8], scale: [0.4, 0.8], amp: 0.8, freq: 1.2, build: (b) => { b.ball(0, 0, 0, 0.4, 0.4, 0.4, { seg: 8, rows: 5, c: C.white, glow: 1 }); ring(b, 0, 0, 0, 0.6, 0.03, { c: C.violet, glow: 1 }, 'y', 16); } },
];

export default {
  people: false,
  sky: {
    top: '#08031e', mid: '#2a0e5e', hor: '#3affc0', fog: '#1a0e40', sun: '#ffffff', sunI: 2.1, sky: '#9a6aff', gnd: '#1a1040', hemi: 1.3,
    night: 0.6, lamp: 1.8, stars: 0.7, cloud: '#6a3aff', cloudA: 0.3, hill: '#140a34', city: '#0e0626', snow: '#4dffb4',
    dir: [0.2, 0.7, 0.4], disc: [0.1, 0.3, -1], near: 50, far: 175, envI: 0.8, haze: 0.5,
  },
  skyline(k) {
    const H = k.H;
    for (let x = 0; x < k.W; x += k.r.range(60, 150)) { const s = k.r.range(14, 40), y = k.r.range(20, 110); for (const o of [0, k.W, -k.W]) { const c = k.city; c.beginPath(); c.moveTo(x + o, H - y - s); c.lineTo(x + o + s, H - y); c.lineTo(x + o, H - y + s * 0.6); c.lineTo(x + o - s, H - y); c.fill(); } }
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { b.box(s * 7.6, -0.5, 0, 0.8, 12.5, 0.8, { c: C.white, metal: 0.6, gloss: 0.7 }); for (let y = 0.5; y < 12; y += 2.2) crystal(b, s * 7.6, y, 0, 1.4, 0.5, { c: COLS[(y / 2.2 | 0) % COLS.length], glow: 0.9 }, 0, 0, y); } },
  birds: [], motes: 'sparkle',
  models: M, track, backdrop(B) {
    B.stars({ n: 1200 });
    B.glow({ dir: [-0.5, 0.35, -0.8], size: 300, a: '#3affc0', b: '#0a0620', soft: 0.7 });
    B.glow({ dir: [0.6, 0.45, -0.7], size: 320, a: '#ff5ad8', b: '#0a0620', soft: 0.7, seed: 7 });
    B.planet({ dir: [0.1, 0.55, -0.85], dist: 330, r: 30, a: '#4dffb4', b: '#4a8aff', c: '#ffffff', glow: '#b45cff', bands: 5, light: [0.5, 0.6, 0.6] });
  },
  life,
};
