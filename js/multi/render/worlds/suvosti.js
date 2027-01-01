import { CHUNK, LANE_X, ROOF_Y, PI, hcyl, rock, ring, wideOf, spanOf, SPAN, ramp, carSpan, roundProfile } from '../kit.js';

// SUV OSTI DUNYOSI — okean tubi: ulkan suvosti binolari, rang-barang baliqlar, akvarium tunnellari, suvosti transporti,
// dengiz tubidagi sirli manzaralar. Tepadan yorug'lik nurlari tushadi, havoda pufakchalar ko'tariladi.

const C = { sand: 0xd8c08a, sandD: 0xb89a62, rock: 0x3a5a66, rockL: 0x5a7a84, coralR: 0xff6a5a, coralP: 0xff7ad0, coralY: 0xffc84a, coralO: 0xff9a3a, weed: 0x3aa85a, weedL: 0x7ad86a, teal: 0x19c2c9, aqua: 0x7dffcf, metal: 0x6a8a94, brass: 0xd8a84a, glass: 0x8ff0ff, dark: 0x0a2a36 };

function ground(b, r) {
  for (const s of [-1, 1]) {
    b.box(s * 6.6, -0.3, -CHUNK / 2, 4.2, 0.25, CHUNK, { c: C.sandD, top: C.sand, skip: '' });
    b.box(s * 48, -0.5, -CHUNK / 2, 78, 0.3, CHUNK, { c: C.sandD, top: 0xc8ae78, skip: '' });
    for (let i = 0; i < 5; i++) rock(b, s * r.range(9, 30), -0.2, -r.range(2, 38), r.range(0.6, 2), r.range(0.4, 1.2), r.range(0.6, 1.6), { c: C.rock, top: C.rockL }, r.int(1, 90));
    for (let i = 0; i < 8; i++) weed(b, r, s * r.range(8.5, 16), -r.range(1, 39), r.range(1.5, 4));
  }
}
function weed(b, r, x, z, h) { const pts = []; for (let k = 0; k <= 6; k++) pts.push([x + Math.sin(k * 0.9 + x) * 0.25, -0.3 + h * k / 6, z]); b.tube(pts, [0.08, 0.08, 0.07, 0.06, 0.05, 0.04, 0.02], 4, { c: r.pick([C.weed, C.weedL]), sway: 1 }); }

// ---------- Yo'l: qumli yo'l, moviy chiroqlar, shisha panjaralar ----------
function track(b, r, far) {
  b.box(0, -0.45, -CHUNK / 2, 9.2, 0.3, CHUNK, { c: C.sandD, top: 0xc2a672, skip: '' });
  for (const X of LANE_X) {
    b.box(X, -0.17, -CHUNK / 2, 2.3, 0.04, CHUNK, { c: 0x9a8058, top: 0xcdb27c, skip: 'b' });
    if (!far) for (let t = 2.5; t < CHUNK; t += 5) for (const s of [-1, 1]) b.ball(X + s * 1.2, -0.12, -t, 0.09, 0.06, 0.09, { seg: 6, rows: 3, c: C.aqua, glow: 1 });
  }
  for (const s of [-1, 1]) { b.box(s * 4.4, -0.3, -CHUNK / 2, 0.5, 0.4, CHUNK, { c: C.metal, top: C.brass, skip: 'b', metal: 0.6, gloss: 0.5 }); b.box(s * 4.4, 0.12, -CHUNK / 2, 0.08, 0.06, CHUNK, { c: C.teal, glow: 1, skip: '' }); }
}

// ---------- Manzara ----------
function brainCoral(b, r, x, z, s) { b.ball(x, -0.3, z, s, s * 0.7, s, { seg: 10, rows: 6, c: r.pick([C.coralP, C.coralY, C.coralO]), ribs: 0, warp: (nx, ny, nz) => 1 + 0.06 * Math.sin(nx * 18) * Math.sin(nz * 18) }); }
function branchCoral(b, r, x, z, h) {
  const c = r.pick([C.coralR, C.coralP, C.coralY]);
  for (let i = 0; i < 5; i++) { const a = r.range(0, PI * 2), t = r.range(0.4, 1); b.tube([[x, -0.3, z], [x + Math.cos(a) * 0.4 * t, -0.3 + h * 0.5, z + Math.sin(a) * 0.4 * t], [x + Math.cos(a) * 0.9 * t, -0.3 + h * t, z + Math.sin(a) * 0.9 * t]], [0.18, 0.12, 0.06], 5, { c }); b.ball(x + Math.cos(a) * 0.9 * t, -0.3 + h * t, z + Math.sin(a) * 0.9 * t, 0.1, 0.1, 0.1, { seg: 5, rows: 3, c: 0xffffff, glow: 0.4 }); }
}
function anemone(b, r, x, z) { b.cyl(x, -0.3, z, 0.35, 0.3, 0.5, 8, { c: 0x8a3aaa }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; b.tube([[x + Math.cos(a) * 0.25, 0.2, z + Math.sin(a) * 0.25], [x + Math.cos(a) * 0.5, 0.75, z + Math.sin(a) * 0.5]], [0.05, 0.02], 3, { c: C.coralP, glow: 0.4 }); } }
function dome(b, x, z, R) {
  b.ball(x, -0.3, z, R, R * 0.8, R, { seg: 16, rows: 7, c: C.glass, top: 0xcffaff, gloss: 1, glow: 0.15 });
  for (let k = 0; k < 8; k++) { const a = k / 8 * PI; b.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * PI; return [x + Math.cos(t) * R * Math.cos(a) * 1.01, -0.3 + Math.sin(t) * R * 0.81, z + Math.cos(t) * R * Math.sin(a) * 1.01]; }), 0.08, 4, { c: C.brass, metal: 0.7 }); }
  b.cyl(x, -0.3, z, R * 1.05, R * 1.05, 0.6, 18, { c: C.metal, metal: 0.6 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.ball(x + Math.cos(a) * R * 0.6, R * 0.35, z + Math.sin(a) * R * 0.6, 0.35, 0.35, 0.35, { seg: 6, rows: 4, c: 0xfff0a0, glow: 1 }); }
}
function uTower(b, x, z, h) { b.cyl(x, -0.3, z, 2.2, 1.6, h, 12, { c: C.metal, metal: 0.5, gloss: 0.5 }); for (let y = 2; y < h; y += 3) for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2, rr = 2.2 - 0.6 * y / h; b.cyl(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 0.3, 0.3, 0.08, 10, { c: 0xfff0a0, glow: 0.9 }); } b.ball(x, h - 0.3, z, 1.8, 1.2, 1.8, { seg: 12, rows: 6, c: C.glass, gloss: 1, glow: 0.2 }); }
function wreck(b, x, z) {
  b.push(x, 0.6, z, 0.5, 1, 0, 0.35);
  b.extrude([[-2.5, 0], [2.5, 0], [3, 3], [-3, 3]], -9, 9, { c: 0x5a4030, top: 0x6a5040 }); b.cyl(0, 3, 0, 0.3, 0.25, 8, 6, { c: 0x4a3020 }); b.box(0, 7, 0, 5, 0.2, 0.2, { c: 0x4a3020 });
  b.pop();
}

const A = [
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * r.range(8, 18), z = -r.range(2, 38); r.chance(0.5) ? branchCoral(b, r, x, z, r.range(1.2, 2.6)) : brainCoral(b, r, x, z, r.range(0.6, 1.3)); } yield; for (let i = 0; i < 4; i++) anemone(b, r, r.pick([-1, 1]) * r.range(8, 14), -r.range(2, 38)); yield; },
  function* (b, r) { ground(b, r); yield; rock(b, -22, 2, -20, 8, 6, 10, { c: C.rock, top: C.rockL }, 3); for (let i = 0; i < 6; i++) branchCoral(b, r, -22 + r.range(-6, 6), -20 + r.range(-8, 8), r.range(1.5, 3)); yield; rock(b, 26, 1, -28, 6, 5, 7, { c: C.rock, top: C.rockL }, 8); yield; },
];
const B = [
  function* (b, r) { ground(b, r); yield; dome(b, -20, -14, 7); yield; dome(b, 24, -28, 9); yield; uTower(b, -32, -32, 18); yield; },
  function* (b, r) { ground(b, r); yield; uTower(b, 18, -10, 22); uTower(b, 30, -30, 14); yield; dome(b, -22, -22, 6); hcyl(b, -12, 1, -22, 0.6, 14, 10, { c: C.metal, metal: 0.6 }); yield; },
];
const Cc = [
  function* (b, r) { ground(b, r); yield; for (const s of [-1, 1]) for (let i = 0; i < 14; i++) weed(b, r, s * r.range(9, 26), -r.range(1, 39), r.range(5, 12)); yield; },
  function* (b, r) { ground(b, r); yield; wreck(b, -20, -20); yield; for (let i = 0; i < 4; i++) brainCoral(b, r, r.pick([-1, 1]) * r.range(9, 16), -r.range(3, 37), r.range(0.7, 1.2)); b.box(18, -0.3, -12, 1.4, 0.9, 1, { c: 0x7a4a24, top: C.brass }); b.ball(18, 0.6, -12, 0.6, 0.3, 0.4, { seg: 8, rows: 4, c: C.coralY, glow: 0.8 }); yield; },
];
/** Akvarium tunneli: shisha quvur, mis halqalar, ichidan nur */
const TUNNEL = [
  function* (b, r) {
    for (let t = 2; t < CHUNK; t += 5) { ring(b, 0, 1, -t, 7.6, 0.32, { c: C.brass, metal: 0.7, gloss: 0.6 }, 'z', 26, [-0.2, PI + 0.2]); ring(b, 0, 1, -t - 0.5, 7.5, 0.06, { c: C.aqua, glow: 1 }, 'z', 26, [-0.2, PI + 0.2]); }
    yield;
    for (let i = 0; i < 12; i++) { const a = 0.1 + i / 11 * (PI - 0.2); b.box(Math.cos(a) * 7.55, 1 + Math.sin(a) * 7.55, -CHUNK / 2, 0.05, 0.05, CHUNK, { c: C.glass, gloss: 1, glow: 0.3, skip: '' }); }
    for (const s of [-1, 1]) b.box(s * 7.3, -0.3, -CHUNK / 2, 1, 1.2, CHUNK, { c: C.metal, metal: 0.6, skip: '' });
    yield;
  },
];

// ---------- To'siqlar ----------
const M = {};
M['low:sCoral'] = (b, r) => { rock(b, 0, 0.2, -0.25, 1.0, 0.3, 0.42, { c: C.rock, top: C.rockL, flat: 1 }, 6); for (let i = 0; i < 4; i++) branchCoral(b, r, -0.7 + i * 0.47, -0.25, r.range(0.55, 0.85)); };
M['low:sChest'] = (b) => {
  b.box(0, 0, -0.25, 1.7, 0.6, 0.48, { c: 0x7a4a24, top: 0x8a5a2a }); b.push(0, 0.6, -0.25, 0, 1, 0, PI / 2); b.cyl(0, -0.85, 0, 0.24, 0.24, 1.7, 10, { c: 0x8a5a2a, arc: [0, PI] }); b.pop();
  for (const x of [-0.6, 0, 0.6]) b.box(x, 0, -0.25, 0.1, 0.86, 0.5, { c: C.brass, metal: 0.8 }); b.ball(0, 0.62, 0.0, 0.5, 0.12, 0.05, { seg: 8, rows: 4, c: C.coralY, glow: 1 });
};
const jellies = (b, w) => {
  for (const s of [-1, 1]) { b.cyl(s * (w / 2 - 0.1), 0, -0.25, 0.12, 0.1, 3.2, 6, { c: C.metal, metal: 0.6 }); b.ball(s * (w / 2 - 0.1), 3.25, -0.25, 0.18, 0.18, 0.18, { seg: 6, rows: 4, c: C.aqua, glow: 1 }); }
  b.box(0, 3.0, -0.25, w, 0.1, 0.1, { c: C.metal, metal: 0.6, skip: '' });
  for (let x = -w / 2 + 0.55; x < w / 2 - 0.4; x += 0.72) {
    b.ball(x, 2.35, -0.25, 0.32, 0.28, 0.32, { seg: 10, rows: 5, c: 0xff9ae8, top: 0xffd4f4, glow: 0.6 });
    for (let k = 0; k < 4; k++) b.tube([[x + (k - 1.5) * 0.12, 2.15, -0.25], [x + (k - 1.5) * 0.15, 1.75, -0.2], [x + (k - 1.5) * 0.1, 1.3, -0.25]], 0.025, 3, { c: 0xffc0ee, glow: 0.5 });
  }
};
M['high:sJelly'] = spanOf(jellies, SPAN.high); M['wideHigh:sJellyW'] = spanOf(jellies, SPAN.wideHigh); M['gantry:sGantry'] = spanOf(jellies, SPAN.gantry);
M['wideLow:sCoralW'] = wideOf(M['low:sCoral']);
M['mid:sKelp'] = (b) => { const pts = []; for (let i = 0; i <= 10; i++) pts.push([-1.15 + 2.3 * i / 10, 1.2 + Math.sin(i * 1.3) * 0.06, -0.15]); b.tube(pts, 0.1, 5, { c: C.weed }); for (let i = 0; i < 6; i++) b.ball(-0.9 + i * 0.36, 1.25, -0.15, 0.16, 0.06, 0.1, { seg: 6, rows: 3, c: C.weedL }); for (const s of [-1, 1]) b.cyl(s * 1.15, 0, -0.15, 0.12, 0.1, 1.4, 6, { c: C.rock }); };
M['block:sRock'] = (b, r) => { rock(b, 0, 1.15, -0.75, 1.0, 1.25, 0.78, { c: C.rock, top: C.rockL }, 24); for (let i = 0; i < 3; i++) anemone(b, r, r.range(-0.5, 0.5), -0.75 + r.range(-0.3, 0.3)); };
M['block:sAnchor'] = (b) => {
  b.cyl(0, 0.2, -0.75, 0.14, 0.14, 2.2, 8, { c: 0x4a5a64, metal: 0.7 }); ring(b, 0, 2.55, -0.75, 0.25, 0.07, { c: 0x4a5a64, metal: 0.7 }, 'z', 12);
  b.box(0, 2.0, -0.75, 1.2, 0.16, 0.18, { c: 0x4a5a64, metal: 0.7 });
  const arc = []; for (let i = 0; i <= 10; i++) { const a = PI + PI * i / 10; arc.push([Math.cos(a) * 0.9, 0.9 + Math.sin(a) * 0.7, -0.75]); } b.tube(arc, 0.13, 6, { c: 0x4a5a64, metal: 0.7 });
  for (const s of [-1, 1]) b.lathe(s * 0.9, 0.85, -0.75, [[0.2, 0], [0.001, 0.4]], 4, { c: 0x4a5a64, metal: 0.7 });
};
M['cart:sMiniSub'] = (b) => { b.push(0, 0.55, -1.2, 0, 1, PI / 2); b.lathe(0, -1.15, 0, [[0.001, 0], [0.5, 0.35], [0.55, 1.5], [0.35, 2.2], [0.001, 2.3]], 12, { c: C.coralY, gloss: 0.7 }); b.pop(); b.ball(0, 0.75, -0.6, 0.3, 0.3, 0.3, { seg: 10, rows: 6, c: C.glass, gloss: 1, glow: 0.3 }); b.box(0, 0.15, -2.3, 0.08, 0.5, 0.3, { c: C.metal }); for (const s of [-1, 1]) b.box(s * 0.45, 0.35, -2.2, 0.35, 0.06, 0.3, { c: C.metal }); };
M['pit:sVent'] = (b, r) => { b.box(0, -0.03, -0.8, 2.2, 0.05, 1.6, { c: 0x05141a, skip: '' }); for (let i = 0; i < 8; i++) b.ball(r.range(-0.8, 0.8), r.range(0.05, 0.5), -r.range(0.2, 1.4), 0.06, 0.06, 0.06, { seg: 5, rows: 3, c: C.glass, glow: 0.8 }); b.ball(0, -0.02, -0.8, 0.6, 0.05, 0.5, { seg: 8, rows: 3, c: 0xff8a3a, glow: 1 }); for (const z of [0.05, -1.65]) rock(b, 0, 0.05, z, 1.1, 0.12, 0.14, { c: C.rock, top: C.rockL }, 2); };
M['log:sMast'] = (b) => { hcyl(b, 0, 0.34, -0.45, 0.32, 2.3, 10, { c: 0x5a4030, top: 0x6a5040 }); for (let i = 0; i < 5; i++) b.ball(-0.9 + i * 0.45, 0.6, -0.45, 0.12, 0.06, 0.12, { seg: 6, rows: 3, c: C.weedL }); hcyl(b, 0.6, 0.34, -0.45, 0.34, 0.08, 10, { c: C.brass, metal: 0.8 }); };
M['ramp:sRamp'] = (b) => ramp(b, { c: C.sandD, top: C.sand, side: C.rock }, (bb, hw, L, h) => { for (const s of [-1, 1]) bb.tube([[s * hw, 0.08, 0], [s * hw, h + 0.05, -L]], 0.07, 4, { c: C.brass, metal: 0.7 }); for (let i = 1; i < 5; i++) { const t = i / 5; bb.ball(0, h * t + 0.06, -L * t, 0.12, 0.05, 0.12, { seg: 6, rows: 3, c: C.aqua, glow: 1 }); } });
// Poyezd: akvarium kapsulalari (ichida baliqlar) va torpeda-kema
function capsule(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1, prof = roundProfile(1.08, 2.7, 0.6, 12);
  b.extrude(prof, z1, z0, { c: 0x5ad8e8, gloss: 1, glow: 0.18 });
  for (const zz of [z0 - 0.4, z1 + 0.4]) ring(b, 0, 1.95, zz, 1.12, 0.1, { c: C.brass, metal: 0.8 }, 'z', 18);
  for (let i = 0; i < 6; i++) { const z = z0 - 1.5 - i * 2, y = 1.4 + (i % 3) * 0.5; b.ball(0.3 * ((i % 2) * 2 - 1), y, z, 0.28, 0.16, 0.08, { seg: 6, rows: 4, c: [C.coralO, C.coralY, C.coralP][i % 3], glow: 0.6 }); }
  b.box(0, ROOF_Y - 0.02, zm, 1.0, 0.06, len - 1.5, { c: C.brass, metal: 0.8, skip: 'b' });
  if (head) { b.push(0, 1.95, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.35, 0], [1.1, 0.7], [0.5, 1.2], [0.001, 1.35]], 14, { c: C.brass, metal: 0.8, gloss: 0.6 }); b.pop(); b.ball(0, 2.0, z0 + 1.0, 0.5, 0.5, 0.3, { seg: 10, rows: 6, c: 0xfff0a0, glow: 1 }); }
}
function torpedo(b, head) {
  const [z0, z1] = carSpan(head), zm = (z0 + z1) / 2, len = z0 - z1, prof = roundProfile(1.08, 2.75, 0.55, 12);
  b.extrude(prof, z1, z0, { c: 0x2a3a4a, gloss: 0.7, metal: 0.5 });
  for (const s of [-1, 1]) { b.box(s * 1.08, 1.9, zm, 0.04, 0.2, len - 0.6, { c: C.teal, glow: 1, skip: '' }); for (let z = z0 - 1.5; z > z1 + 1; z -= 2.2) b.cyl(s * 1.06, 2.5, z, 0.2, 0.2, 0.06, 10, { c: 0xfff0a0, glow: 0.9 }); }
  if (head) { b.push(0, 1.92, z0, 0, 1, PI / 2); b.lathe(0, 0, 0, [[1.38, 0], [1.2, 1.0], [0.6, 2.0], [0.001, 2.3]], 12, { c: 0x2a3a4a, gloss: 0.7, metal: 0.5 }); b.pop(); b.box(0, 3.4, z0 - 2, 0.5, 0.5, 2.5, { c: 0x2a3a4a }); }
  else b.box(0, 3.3, zm, 0.08, 0.5, 1.2, { c: 0x2a3a4a });
}
M['train:sCapsule:head'] = (b) => capsule(b, true); M['train:sCapsule:car'] = (b) => capsule(b, false);
M['train:sTorpedo:head'] = (b) => torpedo(b, true); M['train:sTorpedo:car'] = (b) => torpedo(b, false);
// Harakatlanuvchilar: suzib yuruvchi meduza, yondan suzib keladigan kema, dumalovchi kirpibaliq
M['high:sJellyFloat'] = (b) => {
  b.ball(0, 2.5, -0.25, 1.0, 0.7, 0.9, { seg: 14, rows: 7, c: 0xc06aff, top: 0xf0c8ff, glow: 0.6 });
  for (let k = 0; k < 7; k++) { const x = (k - 3) * 0.28; b.tube([[x, 2.0, -0.25], [x + 0.1, 1.6, -0.2], [x - 0.05, 1.2, -0.25]], 0.035, 3, { c: 0xe8b0ff, glow: 0.6 }); }
  b.ball(0, 2.7, -0.25, 0.4, 0.25, 0.35, { seg: 8, rows: 4, c: 0xffffff, glow: 1 });
};
M['block:sSub'] = (b) => { b.push(0, 1.25, -0.75, 0, 1, 0, PI / 2); b.lathe(0, -1.0, 0, [[0.001, 0], [0.85, 0.35], [1.0, 1.3], [0.6, 1.9], [0.001, 2.0]], 14, { c: C.coralY, gloss: 0.7 }); b.pop(); b.box(0, 2.15, -0.75, 0.6, 0.45, 0.8, { c: C.coralO }); for (const z of [-0.02, -1.48]) b.cyl(0.3, 1.3, z, 0.2, 0.2, 0.04, 10, { c: C.glass, glow: 0.6 }); b.ball(1.05, 1.25, -0.75, 0.16, 0.45, 0.45, { seg: 8, rows: 4, c: C.metal }); };
M['low:sRoll'] = (b) => { b.ball(0, 0, 0, 0.48, 0.48, 0.48, { seg: 14, rows: 9, c: C.coralY, top: 0xfff0a0 }); for (let i = 0; i < 14; i++) { const a = i * 2.4, e = Math.cos(i * 1.7); b.push(Math.cos(a) * Math.sqrt(1 - e * e) * 0.45, e * 0.45, Math.sin(a) * Math.sqrt(1 - e * e) * 0.45, a, 1, 0, Math.acos(e)); b.lathe(0, 0, 0, [[0.05, 0], [0.001, 0.2]], 4, { c: 0xd8a84a }); b.pop(); } for (const s of [-1, 1]) b.ball(s * 0.2, 0.15, 0.42, 0.08, 0.08, 0.05, { seg: 6, rows: 4, c: 0x1a1a1a }); };
// Maxsus bonus: Havo pufagi
M['pick:w:suvosti'] = (b) => { b.ball(0, 0, 0, 0.4, 0.4, 0.4, { seg: 16, rows: 10, c: 0x8ff0ff, top: 0xe8ffff, glow: 0.45, gloss: 1 }); b.ball(-0.14, 0.16, 0.3, 0.1, 0.06, 0.04, { seg: 6, rows: 4, c: 0xffffff, glow: 1 }); ring(b, 0, 0, 0, 0.44, 0.03, { c: C.aqua, glow: 1 }, 'y', 24); };

const fish = (c1, c2) => (b) => { b.ball(0, 0, 0, 0.18, 0.32, 0.55, { seg: 10, rows: 6, c: c1, top: c2 }); b.push(0, 0, -0.55); b.lathe(0, 0, 0, [[0.001, 0], [0.3, -0.35]], 3, { c: c2 }); b.pop(); b.ball(0.12, 0.1, 0.35, 0.05, 0.05, 0.05, { seg: 5, rows: 3, c: 0x111111 }); };
const life = [
  { n: 18, move: 'swim', x: [6, 30], y: [1, 8], scale: [0.6, 1.2], speed: 3, amp: 2.5, build: fish(C.coralO, C.coralY) },
  { n: 14, move: 'swim', x: [8, 40], y: [2, 12], scale: [0.5, 1.0], speed: -2, amp: 3, build: fish(0x3a8aff, 0x9ae0ff) },
  { n: 8, move: 'bob', x: [8, 40], y: [4, 16], scale: [0.6, 1.4], amp: 1.5, freq: 0.7, build: (b) => { b.ball(0, 0, 0, 0.7, 0.5, 0.7, { seg: 12, rows: 6, c: 0xd06aff, top: 0xf4d0ff, glow: 0.7 }); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; b.tube([[Math.cos(a) * 0.4, -0.3, Math.sin(a) * 0.4], [Math.cos(a) * 0.5, -1.2, Math.sin(a) * 0.5], [Math.cos(a) * 0.35, -2, Math.sin(a) * 0.35]], 0.03, 3, { c: 0xe8b0ff, glow: 0.6 }); } } },
  { n: 2, move: 'along', toward: false, x: [40, 70], y: [16, 30], scale: [4, 6], speed: 3, amp: 1, build: (b) => { b.ball(0, 0, 0, 1.2, 1.1, 4, { seg: 12, rows: 7, c: 0x3a5a7a, top: 0x6a8aa8 }); b.push(0, 0, -4); b.lathe(0, 0, 0, [[0.001, 0], [1.8, -1.2]], 3, { c: 0x3a5a7a }); b.pop(); for (const s of [-1, 1]) b.box(s * 1.5, -0.5, 0.8, 2.2, 0.15, 1.2, { c: 0x3a5a7a }); } },
];

export default {
  people: false,
  sky: {
    top: '#022436', mid: '#075a72', hor: '#1aaab8', fog: '#0a5266', sun: '#c8faff', sunI: 1.7, sky: '#5ae0f0', gnd: '#0a3a48', hemi: 1.35,
    night: 0.45, lamp: 1.4, stars: 0, cloud: '#8ff0ff', cloudA: 0.12, hill: '#08404e', city: '#063542', snow: '#bff8ff',
    dir: [0.1, 0.9, 0.3], disc: [0.05, 0.9, -0.3], near: 30, far: 150, envI: 0.7, haze: 0.9,
  },
  skyline(k) {
    k.range({ base: 22, amp: 26, freq: 3, rough: 0.6, seed: 21 });
    for (let x = 0; x < k.W; x += k.r.range(6, 18)) k.poplar(x, k.r.range(20, 70));
  },
  K: {}, first: [1, 0],
  scenes: { old: A, city: B, park: Cc, bridge: TUNNEL },
  gate(b) { for (const s of [-1, 1]) { b.cyl(s * 7.6, -0.5, 0, 0.6, 0.5, 12, 10, { c: C.brass, metal: 0.8 }); b.ball(s * 7.6, 12, 0, 1.0, 1.0, 1.0, { seg: 12, rows: 7, c: C.glass, glow: 0.5, gloss: 1 }); for (let y = 1; y < 11; y += 2.5) ring(b, s * 7.6, y, 0, 0.66, 0.08, { c: C.aqua, glow: 1 }, 'y', 14); } },
  birds: [], motes: 'bubbles',
  models: M, track, backdrop(B) {
    for (const [x, a] of [[-0.3, 0.9], [0.2, 0.85], [0.5, 0.8]]) B.glow({ dir: [x, a, -0.5], size: 260, a: '#bffaff', b: '#0a4a5a', soft: 0.75, seed: x * 10 + 3 });
    B.glow({ dir: [0, -0.2, -1], size: 400, a: '#04202a', b: '#000000', soft: 0.9, add: false });
  },
  life,
};
